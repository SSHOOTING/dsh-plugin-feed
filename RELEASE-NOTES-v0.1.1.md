# v0.1.1 — DSH 0.3.0-rc.4 compatibility

- Fix a startup crash on newer Node.js versions (confirmed on Node 24.22.3, used by DSH 0.3.0-rc.4). `zstdDecompressSync` now decodes concatenated frames in one call; the old frame-by-frame loop decompressed the entire remaining file at every frame offset, causing quadratic work and runaway memory on long DSH sessions.
- Keep best-effort decoding for live sessions with a truncated final frame or a damaged frame, and retain frame-by-frame decoding for older Node.js releases.
- Widen `engines.dsh` to `>=0.2.0-rc.2 <0.4.0-0` and the optional Cordis peer range to `^4.0.4`.
- Add regression tests for concatenated frames, truncated tails, damaged frames, many-frame sessions, and multi-frame session parsing.
