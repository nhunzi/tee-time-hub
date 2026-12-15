"""
Reddit research tool: read what golfers say (frustrations, what they love, how they
pick courses, Capital Region recommendations).

Uses ONLY Reddit's official OAuth Data API (app-only, read-only). It never loads
reddit.com pages, never uses the unauthenticated .json URLs, and never uses scrapers.

Setup (once):
  1. Register an app at https://www.reddit.com/prefs/apps, type "script".
     Reddit now requires approval under its Responsible Builder Policy, and commercial
     use needs a separate agreement with Reddit. Wait for approval before running.
  2. Set three environment variables (never put them in a file in the repo):
       export REDDIT_CLIENT_ID=...        # the short string under the app name
       export REDDIT_CLIENT_SECRET=...    # the "secret" field
       export REDDIT_USERNAME=...         # your Reddit username, goes in the User-Agent
  3. pip install requests

Run from the repo root:
  python pipeline/reddit_search.py "tee time" --sub golf --sub Albany --limit 50 --sort relevance --time year --comments 10
  python pipeline/reddit_search.py --queries-file pipeline/reddit_queries_example.txt --sub golf

Output goes to research/reddit/ (git-ignored: Reddit content must not be committed):
  <date>_<slug>.csv   one row per post or comment (type column). No usernames stored.
  <date>_<slug>.md    readable digest grouped by post.
"""
import argparse
import csv
import datetime
import os
import re
import sys
import time

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "research", "reddit")
TOKEN_URL = "https://www.reddit.com/api/v1/access_token"
API = "https://oauth.reddit.com"
MIN_GAP = 1.1  # seconds between requests: stays under 60 a minute
CSV_FIELDS = ["type", "query", "subreddit", "post_id", "title", "score", "date", "permalink", "text"]

SETUP_HELP = """
Missing Reddit credentials. Setup:
  1. Register an app at https://www.reddit.com/prefs/apps (type "script").
     Reddit requires approval (Responsible Builder Policy); commercial use needs a
     separate agreement with Reddit.
  2. In your terminal:
       export REDDIT_CLIENT_ID=...
       export REDDIT_CLIENT_SECRET=...
       export REDDIT_USERNAME=...
  3. Run this script again.
Missing now: {missing}
"""


class RedditError(Exception):
    pass


# ---------- parsing (no network, tested offline) ----------

def iso_date(utc):
    return datetime.datetime.fromtimestamp(float(utc), datetime.timezone.utc).strftime("%Y-%m-%d")


def parse_posts(listing, query=""):
    """Turn a /search response into post dicts. Author is deliberately dropped."""
    posts = []
    for child in listing.get("data", {}).get("children", []):
        if child.get("kind") != "t3":
            continue
        d = child["data"]
        posts.append({
            "type": "post",
            "query": query,
            "subreddit": d.get("subreddit", ""),
            "post_id": d.get("id", ""),
            "title": d.get("title", ""),
            "score": d.get("score", 0),
            "date": iso_date(d.get("created_utc", 0)),
            "permalink": "https://www.reddit.com" + d.get("permalink", ""),
            "text": d.get("selftext", ""),
        })
    return posts


def parse_comments(response, post):
    """Turn a /comments/{id} response (a list of two listings) into comment dicts."""
    if not isinstance(response, list) or len(response) < 2:
        return []
    comments = []
    for child in response[1].get("data", {}).get("children", []):
        if child.get("kind") != "t1":  # skips "load more" stubs
            continue
        d = child["data"]
        comments.append({
            "type": "comment",
            "query": post["query"],
            "subreddit": post["subreddit"],
            "post_id": post["post_id"],
            "title": post["title"],
            "score": d.get("score", 0),
            "date": iso_date(d.get("created_utc", 0)),
            "permalink": "https://www.reddit.com" + d.get("permalink", ""),
            "text": d.get("body", ""),
        })
    return comments


def trim(text, n):
    text = re.sub(r"\s+", " ", text or "").strip()
    return text if len(text) <= n else text[:n].rstrip() + "..."


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:50] or "search"


# ---------- output ----------

def write_csv(rows, path):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        w.writeheader()
        w.writerows(rows)


def write_markdown(rows, path, heading):
    """Digest grouped by post: title, score, date, link, trimmed text, trimmed comments."""
    lines = [f"# Reddit digest: {heading}", ""]
    current = None
    for r in rows:
        if r["type"] == "post":
            if r["query"] != current:
                current = r["query"]
                lines += [f"## Query: {current}", ""]
            lines.append(f"### {r['title']}")
            lines.append(f"r/{r['subreddit']} · score {r['score']} · {r['date']} · {r['permalink']}")
            lines.append("")
            if r["text"].strip():
                lines += [trim(r["text"], 600), ""]
        else:
            lines.append(f"- ({r['score']}) {trim(r['text'], 400)}")
    lines.append("")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


# ---------- API client ----------

class Reddit:
    def __init__(self, client_id, client_secret, username):
        if requests is None:
            raise RedditError("The requests package is missing. Run: pip install requests")
        self.auth = (client_id, client_secret)
        self.headers = {"User-Agent": f"python:518teetimes-research:v0.1 (by /u/{username})"}
        self.token = None
        self.last = 0.0

    def _pace(self):
        wait = MIN_GAP - (time.time() - self.last)
        if wait > 0:
            time.sleep(wait)
        self.last = time.time()

    def _check(self, resp):
        if resp.status_code == 401:
            raise RedditError("401 Unauthorized: REDDIT_CLIENT_ID or REDDIT_CLIENT_SECRET is wrong. "
                              "Check them at https://www.reddit.com/prefs/apps.")
        if resp.status_code == 403:
            raise RedditError("403 Forbidden: your app is probably not approved for API access yet. "
                              "Reddit requires approval under its Responsible Builder Policy.")
        if resp.status_code >= 400:
            raise RedditError(f"Reddit returned HTTP {resp.status_code}: {resp.text[:200]}")

    def login(self):
        self._pace()
        resp = requests.post(TOKEN_URL, auth=self.auth, headers=self.headers, timeout=30,
                             data={"grant_type": "client_credentials"})
        self._check(resp)
        body = resp.json()
        if "access_token" not in body:
            raise RedditError(f"No access token in Reddit's reply: {str(body)[:200]}")
        self.token = body["access_token"]

    def get(self, path, params=None):
        for _ in range(3):
            self._pace()
            headers = dict(self.headers, Authorization=f"bearer {self.token}")
            resp = requests.get(API + path, headers=headers, params=params, timeout=30)
            if resp.status_code == 429:
                time.sleep(float(resp.headers.get("Retry-After", 30)))
                continue
            self._check(resp)
            remaining = float(resp.headers.get("X-Ratelimit-Remaining", 100))
            if remaining < 3:
                time.sleep(float(resp.headers.get("X-Ratelimit-Reset", 60)) + 1)
            return resp.json()
        raise RedditError("Rate limited by Reddit three times in a row; try again later.")

    def search(self, query, sub, limit, sort, period):
        """Return up to `limit` posts, paging 100 at a time."""
        path = f"/r/{sub}/search" if sub else "/search"
        posts, after = [], None
        while len(posts) < limit:
            params = {"q": query, "sort": sort, "t": period, "limit": min(100, limit - len(posts)),
                      "raw_json": 1, "type": "link"}
            if sub:
                params["restrict_sr"] = 1
            if after:
                params["after"] = after
            listing = self.get(path, params)
            got = parse_posts(listing, query)
            posts += got
            after = listing.get("data", {}).get("after")
            if not after or not got:
                break
        return posts[:limit]

    def top_comments(self, post, n):
        data = self.get(f"/comments/{post['post_id']}",
                        {"sort": "top", "limit": n, "depth": 1, "raw_json": 1})
        return parse_comments(data, post)[:n]


# ---------- CLI ----------

def read_queries(args):
    queries = [args.query] if args.query else []
    if args.queries_file:
        with open(args.queries_file, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    queries.append(line)
    return queries


def main(argv=None):
    p = argparse.ArgumentParser(description="Search Reddit through the official OAuth API.")
    p.add_argument("query", nargs="?", help="search text")
    p.add_argument("--queries-file", help="text file, one query per line (# for comments)")
    p.add_argument("--sub", action="append", default=[], help="subreddit, repeatable; none = all of Reddit")
    p.add_argument("--limit", type=int, default=25, help="max posts per query per subreddit")
    p.add_argument("--sort", default="relevance", choices=["relevance", "hot", "top", "new", "comments"])
    p.add_argument("--time", default="year", choices=["hour", "day", "week", "month", "year", "all"])
    p.add_argument("--comments", type=int, default=0, help="top comments to pull per post (0 = none)")
    args = p.parse_args(argv)

    queries = read_queries(args)
    if not queries:
        p.error("give a query or --queries-file")

    env = {k: os.environ.get(k, "") for k in ("REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "REDDIT_USERNAME")}
    missing = [k for k, v in env.items() if not v]
    if missing:
        print(SETUP_HELP.format(missing=", ".join(missing)), file=sys.stderr)
        return 2

    try:
        reddit = Reddit(env["REDDIT_CLIENT_ID"], env["REDDIT_CLIENT_SECRET"], env["REDDIT_USERNAME"])
        reddit.login()
        rows, seen = [], set()
        for q in queries:
            for sub in args.sub or [None]:
                print(f"Searching {q!r} in {sub or 'all of Reddit'}...")
                for post in reddit.search(q, sub, args.limit, args.sort, args.time):
                    if (q, post["post_id"]) in seen:
                        continue
                    seen.add((q, post["post_id"]))
                    rows.append(post)
                    if args.comments:
                        rows += reddit.top_comments(post, args.comments)
    except RedditError as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1

    os.makedirs(OUT_DIR, exist_ok=True)
    heading = queries[0] if len(queries) == 1 else f"{len(queries)} queries"
    base = os.path.join(OUT_DIR, f"{datetime.date.today().isoformat()}_{slugify(queries[0])}"
                        + ("_and_more" if len(queries) > 1 else ""))
    write_csv(rows, base + ".csv")
    write_markdown(rows, base + ".md", heading)
    print(f"{sum(r['type'] == 'post' for r in rows)} posts, {sum(r['type'] == 'comment' for r in rows)} comments")
    print(f"Wrote {base}.csv and {base}.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
