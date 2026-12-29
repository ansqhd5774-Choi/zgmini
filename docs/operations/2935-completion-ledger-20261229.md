# #2935 Dollar FX completion ledger — 2026-12-29

Status: PASS / 100% for display-only scope.

- PR #2936 main 471a1e1aaa22884b374a54ecc6f0aed7748f3c15; PR #2941 exact HEAD 38ec219067de73c5b56fc0b973c1ce94fa67bba6, CI 5/5, main 70c97fe806028cb1239f0d435308ee779d6a437d.
- Official H.10 release 2026-12-28; Dec 21–25 values 125.6953, 125.6654, 125.7082, 125.3748, ND. Latest observation Dec 24; evaluation Dec 29. FRED direct query timed out; Fed primary source matched in both live checks.
- W06 request #2943, requestId 29350000-1229-4935-8935-202612290001, run 52511661769, jobs 3/3 success, live job 162458770148. Terminal receipt #issuecomment-8184103316.
- Artifact 18140154315, reported SHA256 7ecd3329ddcc1ab6357cc8e8a78ec5edefab3ba847548afbf593c8d5d40076b5, workflow head d786a9b8faaee433999fdb31c8561f60d8bf6e53. Artifact metadata verified, archive not independently downloaded/hashed; screenshots not visually inspected. Permanent readback below extracted from live job logs.
- Production footer confirmed, Cloudflare deployment log not independently available. No PC Writer/Controller/D1/collector changes. Calendar bounded to 2026–2027; unknown holiday release schedule fails closed.
- Browser checks passed actual source parity, score aria label, five comparison cells, marker, hover, horizontal overflow and page errors. Earlier text scrape 0.0 not reproduced in hover; transient visible orb animation not independently measured.

```json
[
  {
    "width": 390,
    "asOfDate": "2026-12-29",
    "observed": "2026-12-24",
    "score": 27.0046319381409,
    "comparisons": [
      "+5.1",
      "+5.7",
      "-9.5",
      "+2.1",
      "-35.7"
    ],
    "geometry": {
      "width": 188,
      "height": 132
    },
    "hover": {
      "date": "2026. 12. 29.",
      "score": "27.0",
      "marker": {
        "x": 349.39064025878906,
        "y": 343.9213562011719
      },
      "plotRight": 349.390625
    },
    "dimensions": {
      "width": 390,
      "scroll": 390
    },
    "header": "미국 달러환율\n\n저장된 시장 점수 기준\n\n데이터 기준일\n2026. 12. 29.",
    "footer": "차트 원칙\n실제 관측일 2026. 12. 24. · 평가일 2026. 12. 29. · 최신 공표값 유지 · 확인된 비교기간만 표시"
  },
  {
    "width": 1280,
    "asOfDate": "2026-12-29",
    "observed": "2026-12-24",
    "score": 27.0046319381409,
    "comparisons": [
      "+5.1",
      "+5.7",
      "-9.5",
      "+2.1",
      "-35.7"
    ],
    "geometry": {
      "width": 806,
      "height": 260
    },
    "hover": {
      "date": "2026. 12. 29.",
      "score": "27.0",
      "marker": {
        "x": 1184.9999389648438,
        "y": 390.0273132324219
      },
      "plotRight": 1185
    },
    "dimensions": {
      "width": 1280,
      "scroll": 1280
    },
    "header": "미국 달러환율\n\n저장된 시장 점수 기준\n\n데이터 기준일\n2026. 12. 29.",
    "footer": "차트 원칙\n실제 관측일 2026. 12. 24. · 평가일 2026. 12. 29. · 최신 공표값 유지 · 확인된 비교기간만 표시"
  }
]
```
