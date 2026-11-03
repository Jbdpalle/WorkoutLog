export type WaistUnit = "cm" | "in";

const CM_PER_IN = 2.54;

export function cmToDisplay(cm: number, unit: WaistUnit): number {
  return unit === "in" ? cm / CM_PER_IN : cm;
}

export function displayToCm(value: number, unit: WaistUnit): number {
  return unit === "in" ? value * CM_PER_IN : value;
}
