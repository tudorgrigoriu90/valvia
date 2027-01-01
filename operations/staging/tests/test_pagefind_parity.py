"""Synthetic CBOR inputs, no clinical data or external requests."""
import gzip
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "code"))
from pagefind_parity import SIGNATURE, compare, tree


def tag(major, value):
    if value < 24:
        return bytes([(major << 5) | value])
    return bytes([(major << 5) | 24, value])


def encode(value):
    if type(value) is int:
        return tag(0, value) if value >= 0 else tag(1, -1 - value)
    if isinstance(value, str):
        data = value.encode("utf-8")
        return tag(3, len(data)) + data
    if isinstance(value, list):
        return tag(4, len(value)) + b"".join(map(encode, value))
    raise ValueError("unsupported fixture type")


def write_chunk(path, value):
    path.write_bytes(gzip.compress(SIGNATURE + encode(value), mtime=0))


def fixture(root, reversed_ids=False, changed_weight=False, filters=False, extra_chunk=False):
    directory = root / "pagefind"
    (directory / "fragment").mkdir(parents=True)
    (directory / "index").mkdir()
    ids = ["en_1111111", "en_2222222"]
    for key in ids:
        (directory / "fragment" / (key + ".pf_fragment")).write_bytes(b"synthetic " + key.encode())
    if reversed_ids:
        ids.reverse()
    meta_id, chunk_id = ("en_bbbbbbbbbb", "en_bbbbbbb") if reversed_ids else ("en_aaaaaaaaaa", "en_aaaaaaa")
    entry = {"version": "1.6.0", "languages": {"en": {"hash": meta_id, "wasm": "en", "page_count": 2}}}
    (directory / "pagefind-entry.json").write_text(json.dumps(entry), encoding="utf-8")
    write_chunk(directory / ("pagefind." + meta_id + ".pf_meta"),
                ["1.6.0", [[key, 10, ""] for key in ids], [["fixture", "word", chunk_id]],
                 [["unexpected", "en_3333333"]] if filters else [], [], ["title"]])
    # Exact same word/variant positions on the same stable document, but
    # each build has independently assigned document numbers.
    a, b = [0, 1, []], [1, 2, [-1, 0]]
    a[1] = [-26 if changed_weight else -25, 1]
    b[1] = [-25, 3]
    if reversed_ids:
        a, b = [1, a[1], a[2]], [0, b[1], b[2]]
        rows = [b, a]
        variants = [["wörd", [[1, [-25, 4], []]]]]
    else:
        rows = [a, b]
        variants = [["wörd", [[0, [-25, 4], []]]]]
    write_chunk(directory / "index" / (chunk_id + ".pf_index"), [[["fixture", rows, []], ["word", [], variants]]])
    (directory / "pagefind.js").write_bytes(b"synthetic runtime")
    if extra_chunk:
        write_chunk(directory / "index" / "en_3333333.pf_index", [[]])
    return tree(root)[0]


class PagefindParity(unittest.TestCase):
    def test_fragment_identity_not_local_page_number(self):
        with tempfile.TemporaryDirectory() as directory:
            a, b = Path(directory) / "production", Path(directory) / "stage"
            ha, hb = fixture(a), fixture(b, reversed_ids=True)
            result = compare(a, b, ha, hb)
            self.assertTrue(result["searchIndexParityVerified"])
            self.assertFalse(result["publicationEligible"])
            self.assertFalse(result["independentParityVerified"])
            self.assertEqual(result["postings"], 3)

    def test_mismatched_term_weight_is_not_removed(self):
        with tempfile.TemporaryDirectory() as directory:
            a, b = Path(directory) / "production", Path(directory) / "stage"
            ha, hb = fixture(a), fixture(b, reversed_ids=True, changed_weight=True)
            with self.assertRaisesRegex(ValueError, "semantic difference: terms"):
                compare(a, b, ha, hb)

    def test_unimplemented_index_feature_or_extra_chunk_fails_closed(self):
        for options, message in [({"filters": True}, "filters/sorts"), ({"extra_chunk": True}, "unexpected Pagefind index asset")]:
            with self.subTest(options=options), tempfile.TemporaryDirectory() as directory:
                a, b = Path(directory) / "production", Path(directory) / "stage"
                ha, hb = fixture(a), fixture(b, reversed_ids=True, **options)
                with self.assertRaisesRegex(ValueError, message):
                    compare(a, b, ha, hb)

    def test_mutated_fragment_and_wrong_archive_identity_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            a, b = Path(directory) / "production", Path(directory) / "stage"
            ha, hb = fixture(a), fixture(b, reversed_ids=True)
            (b / "pagefind/fragment/en_1111111.pf_fragment").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "exact independently verified tree"):
                compare(a, b, ha, hb)
            modified = tree(b)[0]
            with self.assertRaisesRegex(ValueError, "semantic difference: fragments"):
                compare(a, b, ha, modified)


if __name__ == "__main__":
    unittest.main()
