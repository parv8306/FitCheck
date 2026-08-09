import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pencil, Ruler, Sparkles, Check } from "lucide-react";
import { Layout } from "../components/Layout";
import { FitTabs } from "../components/FitTabs";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/utils";
import { cmToInches, inchesToCm, formatLength } from "../lib/units";
import { UnitToggle, BodyInputUnitToggle } from "../components/UnitToggle";
import { useUnitMode } from "../context/UnitContext";

const GENDERS = [
  { value: "neutral", label: "Neutral" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const MEASURE_FIELDS = [
  { key: "chestCm", label: "Chest", hint: "around fullest" },
  { key: "waistCm", label: "Waist", hint: "narrowest" },
  { key: "hipCm", label: "Hip", hint: "widest" },
  { key: "shoulderCm", label: "Shoulder", hint: "bone to bone" },
];

export default function OnboardingPage() {
  const { user, refresh, setHasProfile, loading: authLoading } = useAuth();
  const { unitMode } = useUnitMode();
  const nav = useNavigate();
  const [heightCm, setHeightCm] = useState(170);
  const [heightInput, setHeightInput] = useState("67");
  const [bodyInputUnit, setBodyInputUnit] = useState("in");
  const [weightKg, setWeightKg] = useState(68);
  const [gender, setGender] = useState("neutral");
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [measuresCm, setMeasuresCm] = useState({
    chestCm: "",
    waistCm: "",
    hipCm: "",
    shoulderCm: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  function heightCmFromInput(raw, unit = bodyInputUnit) {
    const n = Number(raw);
    if (!raw || Number.isNaN(n)) return null;
    return unit === "cm" ? n : inchesToCm(n, 0);
  }

  function heightInputFromCm(cm, unit = bodyInputUnit) {
    if (!cm) return "";
    return unit === "cm" ? String(cm) : String(cmToInches(cm, 0) ?? "");
  }

  function measureInputFromCm(cm, unit = bodyInputUnit) {
    if (cm === "" || cm == null) return "";
    const n = Number(cm);
    if (Number.isNaN(n)) return "";
    return unit === "cm" ? String(n) : String(cmToInches(n) ?? "");
  }

  function measureCmFromInput(raw, unit = bodyInputUnit) {
    const n = Number(raw);
    if (!raw || Number.isNaN(n)) return null;
    return unit === "cm" ? n : inchesToCm(n);
  }

  function switchBodyInputUnit(next) {
    setBodyInputUnit(next);
    setHeightInput(heightInputFromCm(heightCm, next));
  }

  useEffect(() => {
    if (!user) {
      setLoaded(true);
      return;
    }
    api
      .getProfile()
      .then((d) => {
        const p = d.profile;
        setProfile(p);
        setHeightCm(p.heightCm);
        setHeightInput(heightInputFromCm(p.heightCm, bodyInputUnit));
        setWeightKg(p.weightKg);
        setGender(p.gender || "neutral");
        setMeasuresCm({
          chestCm: p.chestCm,
          waistCm: p.waistCm,
          hipCm: p.hipCm,
          shoulderCm: p.shoulderCm,
        });
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [user]);

  if (authLoading || !loaded) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl px-4 py-20 text-center text-muted">Loading…</div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="relative mx-auto max-w-lg overflow-hidden px-4 py-16 sm:py-20">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
          <div className="relative rounded-[2rem] border border-line bg-gradient-to-br from-stone via-paper to-accent-soft p-8 text-center sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-paper shadow-lg shadow-accent/30">
              <Ruler className="h-7 w-7" />
            </div>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Your fit starts here
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Sign in to save height, weight, and measurements — then get size advice on every product.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <Link
                to="/login"
                className="rounded-full bg-stone py-3.5 text-center text-sm font-bold text-ink ring-1 ring-line transition hover:bg-paper"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-full bg-accent py-3.5 text-center text-sm font-bold text-paper shadow-md shadow-accent/25 transition hover:opacity-95"
              >
                Join free
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  async function calculate(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const parsedHeight = heightCmFromInput(heightInput);
      if (parsedHeight == null || parsedHeight < 100 || parsedHeight > 250) {
        throw new Error("Enter a valid height: 100–250 cm or 39–98 in.");
      }
      const data = await api.saveProfile({
        heightCm: parsedHeight,
        weightKg: Number(weightKg),
        gender,
      });
      setProfile(data.profile);
      setHeightCm(data.profile.heightCm);
      setHeightInput(heightInputFromCm(data.profile.heightCm, bodyInputUnit));
      setMeasuresCm({
        chestCm: data.profile.chestCm,
        waistCm: data.profile.waistCm,
        hipCm: data.profile.hipCm,
        shoulderCm: data.profile.shoulderCm,
      });
      setEditing(false);
      setHasProfile(true);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveManual(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const parsedHeight = heightCmFromInput(heightInput);
      if (parsedHeight == null || parsedHeight < 100 || parsedHeight > 250) {
        throw new Error("Enter a valid height: 100–250 cm or 39–98 in.");
      }
      const data = await api.saveProfile({
        heightCm: parsedHeight,
        weightKg: Number(weightKg),
        gender,
        chestCm: Number(measuresCm.chestCm),
        waistCm: Number(measuresCm.waistCm),
        hipCm: Number(measuresCm.hipCm),
        shoulderCm: Number(measuresCm.shoulderCm),
      });
      setProfile(data.profile);
      setHeightCm(data.profile.heightCm);
      setHeightInput(heightInputFromCm(data.profile.heightCm, bodyInputUnit));
      setMeasuresCm({
        chestCm: data.profile.chestCm,
        waistCm: data.profile.waistCm,
        hipCm: data.profile.hipCm,
        shoulderCm: data.profile.shoulderCm,
      });
      setProfile(data.profile);
      setEditing(false);
      setHasProfile(true);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <div className="relative mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="pointer-events-none absolute -left-20 top-0 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-10 bottom-20 h-48 w-48 rounded-full bg-glow/20 blur-3xl" />

        <div className="relative">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-accent">
            <Sparkles className="h-3 w-3" />
            Fit tab
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Know your size
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
            Enter height in inches or cm using the In/Cm toggle. Use the units toggle below to
            view measurements in inches, cm, or both.
          </p>
        </div>

        <div className="relative mt-6">
          <FitTabs />
        </div>

        <form
          onSubmit={calculate}
          className="relative mt-8 space-y-5 rounded-[1.75rem] border border-line bg-paper p-5 shadow-[0_12px_40px_rgba(0,0,0,0.04)] sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
              Body stats
            </span>
            <UnitToggle compact />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                  Height
                </span>
                <BodyInputUnitToggle value={bodyInputUnit} onChange={switchBodyInputUnit} />
              </div>
              <input
                type="number"
                min={bodyInputUnit === "cm" ? 100 : 39}
                max={bodyInputUnit === "cm" ? 250 : 98}
                step={1}
                className="mt-1.5 w-full rounded-2xl border border-line bg-stone px-4 py-3.5 text-base font-semibold outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                value={heightInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setHeightInput(raw);
                  const cm = heightCmFromInput(raw);
                  if (cm != null) setHeightCm(cm);
                }}
                required
              />
              {unitMode === "both" && heightCm && (
                <p className="mt-1 text-[11px] text-muted">
                  {formatLength(heightCm, "both", 0)}
                </p>
              )}
            </label>
            <label className="block">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                Weight (kg)
              </span>
              <input
                type="number"
                min={30}
                max={250}
                className="mt-1.5 w-full rounded-2xl border border-line bg-stone px-4 py-3.5 text-base font-semibold outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />
            </label>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
              Body type estimate
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGender(g.value)}
                  className={cn(
                    "rounded-full px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition",
                    gender === g.value
                      ? "bg-deep text-paper shadow-sm"
                      : "bg-stone text-muted hover:text-ink"
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {error && !editing && <p className="text-sm font-medium text-vibrant">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full disabled:opacity-60"
          >
            {saving && !editing ? "Calculating…" : profile ? "Recalculate measurements" : "Calculate my fit"}
          </button>
        </form>

        {profile && (
          <div className="relative mt-6 overflow-hidden rounded-[1.75rem] border border-accent/25 bg-gradient-to-br from-accent-soft via-paper to-stone p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-accent">
                  <Check className="h-3.5 w-3.5" />
                  Your measurements
                </p>
                <p className="mt-1 text-sm text-muted">
                  Used for size advice across the shop
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <UnitToggle compact />
                {!editing ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-xs font-bold uppercase tracking-wider text-ink ring-1 ring-line transition hover:ring-accent hover:text-accent"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setMeasuresCm({
                      chestCm: profile.chestCm,
                      waistCm: profile.waistCm,
                      hipCm: profile.hipCm,
                      shoulderCm: profile.shoulderCm,
                    });
                    setHeightCm(profile.heightCm);
                    setHeightInput(heightInputFromCm(profile.heightCm, bodyInputUnit));
                    setError("");
                  }}
                  className="rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider text-muted hover:text-ink"
                >
                  Cancel
                </button>
              )}
              </div>
            </div>

            {!editing && profile && (
              <div className="mt-4 rounded-xl bg-paper/60 px-4 py-3 text-sm ring-1 ring-line/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Height </span>
                <span className="font-sans text-sm font-semibold tabular-nums text-ink">
                  {formatLength(profile.heightCm, unitMode, 0)}
                </span>
              </div>
            )}

            {!editing ? (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {MEASURE_FIELDS.map((f) => (
                  <div
                    key={f.key}
                    className="rounded-2xl bg-paper/80 px-4 py-4 ring-1 ring-line/80 backdrop-blur-sm"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      {f.label}
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-ink sm:text-xl">
                      {unitMode === "cm"
                        ? formatLength(profile[f.key], "cm")
                        : unitMode === "both"
                          ? formatLength(profile[f.key], "both")
                          : formatLength(profile[f.key], "inches")}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <form onSubmit={saveManual} className="mt-6 space-y-4">
                <div className="flex items-center justify-end">
                  <BodyInputUnitToggle value={bodyInputUnit} onChange={switchBodyInputUnit} />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {MEASURE_FIELDS.map((f) => (
                    <label key={f.key} className="block">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        {f.label}{" "}
                        <span className="font-normal normal-case tracking-normal opacity-70">
                          ({f.hint})
                        </span>
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min={bodyInputUnit === "cm" ? 25 : 10}
                        max={bodyInputUnit === "cm" ? 200 : 80}
                        className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-semibold outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                        value={measureInputFromCm(measuresCm[f.key], bodyInputUnit)}
                        onChange={(e) => {
                          const cm = measureCmFromInput(e.target.value, bodyInputUnit);
                          if (cm != null) {
                            setMeasuresCm((m) => ({ ...m, [f.key]: cm }));
                          } else if (!e.target.value) {
                            setMeasuresCm((m) => ({ ...m, [f.key]: "" }));
                          }
                        }}
                        required
                      />
                      <span className="mt-0.5 text-[10px] text-muted">
                        {bodyInputUnit === "cm" ? "cm" : "in"}
                      </span>
                    </label>
                  ))}
                </div>
                {error && <p className="text-sm font-medium text-vibrant">{error}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary w-full sm:w-auto disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save measurements"}
                </button>
              </form>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => nav("/shop/men")}
                className="rounded-full bg-deep px-5 py-3 text-xs font-bold uppercase tracking-wider text-paper transition hover:bg-accent"
              >
                Shop men
              </button>
              <button
                type="button"
                onClick={() => nav("/shop/women")}
                className="rounded-full bg-paper px-5 py-3 text-xs font-bold uppercase tracking-wider text-ink ring-1 ring-line transition hover:ring-ink"
              >
                Shop women
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
