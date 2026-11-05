/// Meal slots used across the day, matching the Playbook's "day on the plan" timeline.
export const MEAL_SLOTS = [
  "breakfast",
  "morning_snack",
  "main_meal",
  "afternoon_snack",
  "dinner",
  "dessert",
] as const;

export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  morning_snack: "Morning snack",
  main_meal: "Main meal",
  afternoon_snack: "Afternoon snack",
  dinner: "Dinner",
  dessert: "~10pm / dessert",
};

export type PresetFood = {
  name: string;
  /// Rough estimate, not a lab-measured value — flagged as such wherever shown.
  calories: number;
};

/// The Playbook's proposed meals, each given an approximate calorie value so a
/// pick from this list can auto-fill calories. These are reasonable estimates
/// for the ingredients described, not precise figures — there's no nutrition
/// database behind this app, so treat them as ballpark, not exact.
export const PRESET_FOODS: Record<MealSlot, PresetFood[]> = {
  breakfast: [
    { name: "3-egg omelette + 1 roti", calories: 380 },
    { name: "Boiled eggs (3) + banana", calories: 330 },
    { name: "Overnight oats (oats + milk + curd)", calories: 350 },
    { name: "2 besan chillas + curd", calories: 320 },
  ],
  morning_snack: [
    { name: "Roasted chana (handful)", calories: 120 },
    { name: "Peanuts (handful)", calories: 160 },
    { name: "Fruit (banana or apple)", calories: 100 },
  ],
  main_meal: [
    { name: "2 roti + dal + egg curry + curd", calories: 550 },
    { name: "1 cup rice + chicken curry + salad", calories: 600 },
    { name: "2 roti + paneer bhurji + curd", calories: 580 },
  ],
  afternoon_snack: [
    { name: "Sprouts / chana chaat", calories: 150 },
    { name: "Whey + fruit", calories: 220 },
    { name: "Buttermilk + peanuts", calories: 200 },
  ],
  dinner: [
    { name: "3-egg omelette + veg", calories: 280 },
    { name: "Chicken + stir-fried veg", calories: 350 },
    { name: "Paneer tikka (pan-fried) + salad", calories: 320 },
  ],
  dessert: [
    { name: "Whey with water", calories: 120 },
    { name: "Glass of milk", calories: 150 },
    { name: "Fruit", calories: 90 },
    { name: "Protein bar", calories: 200 },
  ],
};

export function calorieNote(): string {
  return "Calories for Playbook meals are rough estimates for the ingredients described, not measured values.";
}
