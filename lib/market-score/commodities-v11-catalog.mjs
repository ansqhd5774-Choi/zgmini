export const COMMODITIES_V11_ITEMS=Object.freeze([
  {
    "id": "E1",
    "sector": "SEC_E",
    "label": "WTI 원유",
    "seriesId": "DCOILWTICO",
    "source": "FRED",
    "frequency": "daily",
    "window": 756
  },
  {
    "id": "E2",
    "sector": "SEC_E",
    "label": "브렌트 원유",
    "seriesId": "DCOILBRENTEU",
    "source": "FRED",
    "frequency": "daily",
    "window": 756
  },
  {
    "id": "E3",
    "sector": "SEC_E",
    "label": "천연가스",
    "seriesId": "DHHNGSP",
    "source": "FRED",
    "frequency": "daily",
    "window": 756
  },
  {
    "id": "E4",
    "sector": "SEC_E",
    "label": "석탄",
    "seriesId": "PCOALAUUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I1",
    "sector": "SEC_I",
    "label": "구리",
    "seriesId": "PCOPPUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I2",
    "sector": "SEC_I",
    "label": "알루미늄",
    "seriesId": "PALUMUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I3",
    "sector": "SEC_I",
    "label": "철광석",
    "seriesId": "PIORECRUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I4",
    "sector": "SEC_I",
    "label": "아연",
    "seriesId": "PZINCUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I5",
    "sector": "SEC_I",
    "label": "니켈",
    "seriesId": "PNICKUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I6",
    "sector": "SEC_I",
    "label": "주석",
    "seriesId": "PTINUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "I7",
    "sector": "SEC_I",
    "label": "납",
    "seriesId": "PLEADUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "P1",
    "sector": "SEC_P",
    "label": "금",
    "seriesId": "GLD",
    "source": "MARKETPARQUET_PAID",
    "frequency": "daily",
    "window": 756
  },
  {
    "id": "P2",
    "sector": "SEC_P",
    "label": "은",
    "seriesId": "SLV",
    "source": "MARKETPARQUET_PAID",
    "frequency": "daily",
    "window": 756
  },
  {
    "id": "F1",
    "sector": "SEC_F",
    "label": "밀",
    "seriesId": "PWHEAMTUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F2",
    "sector": "SEC_F",
    "label": "옥수수",
    "seriesId": "PMAIZMTUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F3",
    "sector": "SEC_F",
    "label": "대두",
    "seriesId": "PSOYBUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F4",
    "sector": "SEC_F",
    "label": "쌀",
    "seriesId": "PRICENPQUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F5",
    "sector": "SEC_F",
    "label": "소고기",
    "seriesId": "PBEEFUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F6",
    "sector": "SEC_F",
    "label": "돼지고기",
    "seriesId": "PPORKUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F7",
    "sector": "SEC_F",
    "label": "닭고기",
    "seriesId": "PPOULTUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F8",
    "sector": "SEC_F",
    "label": "설탕",
    "seriesId": "PSUGAISAUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "F9",
    "sector": "SEC_F",
    "label": "커피",
    "seriesId": "PCOFFOTMUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "R1",
    "sector": "SEC_R",
    "label": "목재 생산자물가지수 (미국 목재·목제품 대체 지표)",
    "seriesId": "WPU081",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "R2",
    "sector": "SEC_R",
    "label": "면화",
    "seriesId": "PCOTTINDUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  },
  {
    "id": "R3",
    "sector": "SEC_R",
    "label": "천연고무",
    "seriesId": "PRUBBUSDM",
    "source": "FRED",
    "frequency": "monthly",
    "window": 36
  }
].map(Object.freeze));
export const COMMODITIES_V11_SECTORS=Object.freeze([
  {
    "id": "SEC_E",
    "label": "에너지",
    "weight": 0.25
  },
  {
    "id": "SEC_I",
    "label": "산업금속",
    "weight": 0.25
  },
  {
    "id": "SEC_P",
    "label": "귀금속",
    "weight": 0.1
  },
  {
    "id": "SEC_F",
    "label": "식량·농축산",
    "weight": 0.3
  },
  {
    "id": "SEC_R",
    "label": "비식용 원료",
    "weight": 0.1
  }
].map(Object.freeze));
