// Display only: preserve the original state for calculations and accessibility.
export function compactMarketState(state='') {
  const label=String(state).trim();
  if(label.includes('공포')&&/극단|극도|극심/.test(label))return '극공';
  if(label.includes('탐욕')&&/극단|극도|극심/.test(label))return '극탐';
  return label;
}
