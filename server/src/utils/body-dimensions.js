/** Estimate body circumferences (cm) from height + weight. */

function predict(heightCm, weightKg, gender) {
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const male = gender === "male" || gender === "men";
  const a = male
    ? { chest: [1.685, 0.573, 92.2], waist: [2.032, 0.533, 78.9], hip: [1.598, 0.493, 88.5], shoulder: [0.181, 0.117, 42.7] }
    : { chest: [1.789, 0.498, 94.1], waist: [2.17, 0.688, 79.2], hip: [2.433, 0.701, 89.4], shoulder: [0.452, 0.377, 43.6] };

  const apply = ([ca, cb, cc]) =>
    Math.round(ca * (bmi - 22) + cb * (heightCm - 170) + cc);

  return {
    chestCm: apply(a.chest),
    waistCm: apply(a.waist),
    hipCm: apply(a.hip),
    shoulderCm: apply(a.shoulder),
    bmi: Math.round(bmi * 10) / 10,
  };
}

export function calculateBodyDimensions({ heightCm, weightKg, gender = "neutral" }) {
  if (gender === "neutral") {
    const m = predict(heightCm, weightKg, "male");
    const f = predict(heightCm, weightKg, "female");
    return {
      chestCm: Math.round((m.chestCm + f.chestCm) / 2),
      waistCm: Math.round((m.waistCm + f.waistCm) / 2),
      hipCm: Math.round((m.hipCm + f.hipCm) / 2),
      shoulderCm: Math.round((m.shoulderCm + f.shoulderCm) / 2),
      bmi: Math.round(((m.bmi + f.bmi) / 2) * 10) / 10,
    };
  }
  return predict(heightCm, weightKg, gender);
}
