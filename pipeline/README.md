# Pipeline scripts

## Reddit research tool

`reddit_search.py` searches Reddit for what golfers say (frustrations, what they love, how they pick courses, Capital Region recommendations). It uses only Reddit's official OAuth API (read-only, app-only login). Output goes to `research/reddit/`, which is git-ignored: Reddit content must not be committed. No usernames are saved.

**Before you can run it**
1. Register an app at https://www.reddit.com/prefs/apps, type **script**.
2. Reddit now requires approval for API access under its Responsible Builder Policy, and commercial use needs a separate agreement with Reddit. Until the app is approved, Reddit answers 403 and the script says so.
3. Set environment variables (never save them in a file in the repo):

```
export REDDIT_CLIENT_ID=...       # short string under the app name
export REDDIT_CLIENT_SECRET=...   # the "secret" field
export REDDIT_USERNAME=...        # your Reddit username, used in the User-Agent
pip install requests
```

**Examples** (run from the repo root)

```
python pipeline/reddit_search.py "tee time" --sub golf --sub Albany --limit 50 --sort relevance --time year --comments 10
python pipeline/reddit_search.py --queries-file pipeline/reddit_queries_example.txt --sub golf --comments 5
python pipeline/reddit_search.py "best public course near Albany"
```

With no `--sub`, it searches all of Reddit. Each run writes `research/reddit/<date>_<slug>.csv` (one row per post or comment, `type` column) and a `.md` digest grouped by post.

The script waits between requests and respects Reddit's rate-limit headers (under 60 requests a minute). Offline test, no network: `python pipeline/test_reddit_search.py`.
