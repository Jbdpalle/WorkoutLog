/// Standard BMI = weight(kg) / height(m)^2. A rough proxy for body composition,
/// not a body-fat measurement — doesn't account for muscle mass, frame, etc.
export function calcBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}
