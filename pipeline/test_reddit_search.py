"""Offline test for reddit_search.py: parsing, CSV and markdown, no network.
Run: python pipeline/test_reddit_search.py
"""
import csv
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reddit_search as rs

FAKE_SEARCH = {"data": {"after": None, "children": [
    {"kind": "t3", "data": {"id": "abc", "subreddit": "golf", "title": "GolfNow fees are crazy",
                            "score": 120, "created_utc": 1765000000, "author": "someuser",
                            "permalink": "/r/golf/comments/abc/golfnow_fees/",
                            "selftext": "I paid a $3 fee\n\non a $40 round " + "x" * 800}},
    {"kind": "t5", "data": {"id": "skipme"}},
]}}
FAKE_COMMENTS = [
    {"data": {"children": []}},
    {"data": {"children": [
        {"kind": "t1", "data": {"score": 55, "created_utc": 1765003600, "author": "other",
                                "body": "Book direct, same price.",
                                "permalink": "/r/golf/comments/abc/golfnow_fees/c1/"}},
        {"kind": "more", "data": {"count": 12}},
    ]}},
]


def main():
    posts = rs.parse_posts(FAKE_SEARCH, "GolfNow fees")
    assert len(posts) == 1 and posts[0]["title"] == "GolfNow fees are crazy"
    assert posts[0]["date"] == "2025-12-06", posts[0]["date"]
    comments = rs.parse_comments(FAKE_COMMENTS, posts[0])
    assert len(comments) == 1 and comments[0]["type"] == "comment"
    rows = posts + comments
    assert not any("someuser" in str(r.values()) or "other" in r["text"] for r in rows)
    assert "author" not in rs.CSV_FIELDS

    with tempfile.TemporaryDirectory() as d:
        rs.write_csv(rows, os.path.join(d, "t.csv"))
        with open(os.path.join(d, "t.csv"), encoding="utf-8") as f:
            back = list(csv.DictReader(f))
        assert [r["type"] for r in back] == ["post", "comment"]
        assert "\n\n" in back[0]["text"]  # multi-line text survives the CSV
        rs.write_markdown(rows, os.path.join(d, "t.md"), "GolfNow fees")
        md = open(os.path.join(d, "t.md"), encoding="utf-8").read()
        assert "### GolfNow fees are crazy" in md and "Book direct" in md and "..." in md
        assert "someuser" not in md
    assert rs.slugify("GolfNow fees?!") == "golfnow-fees"
    print("OK: all offline checks passed")


if __name__ == "__main__":
    main()
