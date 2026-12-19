import Std

set_option autoImplicit false

namespace PhiFraction

def reduce (n d : Nat) : Nat × Nat :=
  let g := Nat.gcd n d
  (n / g, d / g)

theorem denominator_positive (n d : Nat) (hd : 0 < d) :
    0 < (reduce n d).2 :=
  Nat.div_gcd_pos_of_pos_right n hd

theorem preserves_value (n d : Nat) :
    (reduce n d).1 * d = n * (reduce n d).2 := by
  let g := Nat.gcd n d
  have hn : n / g * g = n :=
    Nat.div_mul_cancel (Nat.gcd_dvd_left n d)
  have hd : d / g * g = d :=
    Nat.div_mul_cancel (Nat.gcd_dvd_right n d)
  change n / g * d = n * (d / g)
  calc
    n / g * d = n / g * (d / g * g) :=
      congrArg (fun x : Nat => n / g * x) hd.symm
    _ = (n / g * g) * (d / g) := by ac_rfl
    _ = n * (d / g) := congrArg (fun x : Nat => x * (d / g)) hn

theorem reduced_coprime (n d : Nat) (hd : 0 < d) :
    Nat.gcd (reduce n d).1 (reduce n d).2 = 1 := by
  let g := Nat.gcd n d
  have hg : 0 < g := Nat.gcd_pos_of_pos_right n hd
  change Nat.gcd (n / g) (d / g) = 1
  calc
    _ = g / g := Nat.gcd_div (Nat.gcd_dvd_left n d) (Nat.gcd_dvd_right n d)
    _ = 1 := Nat.div_self hg

theorem idempotent (n d : Nat) (hd : 0 < d) :
    reduce (reduce n d).1 (reduce n d).2 = reduce n d := by
  change ((reduce n d).1 / Nat.gcd (reduce n d).1 (reduce n d).2,
          (reduce n d).2 / Nat.gcd (reduce n d).1 (reduce n d).2) = reduce n d
  rw [reduced_coprime n d hd, Nat.div_one, Nat.div_one] <;>
    (cases reduce n d <;> rfl)

def signed (negative : Bool) (magnitude : Nat) : Int :=
  if negative then -(Int.ofNat magnitude) else Int.ofNat magnitude

theorem preserves_signed_value (negative : Bool) (n d : Nat) :
    signed negative (reduce n d).1 * Int.ofNat d =
      signed negative n * Int.ofNat (reduce n d).2 := by
  have h := congrArg Int.ofNat (preserves_value n d)
  have h' : Int.ofNat (reduce n d).1 * Int.ofNat d =
      Int.ofNat n * Int.ofNat (reduce n d).2 := by
    change ((reduce n d).1 : Int) * (d : Int) = (n : Int) * ((reduce n d).2 : Int)
    change (((reduce n d).1 * d : Nat) : Int) = ((n * (reduce n d).2 : Nat) : Int) at h
    simpa only [Int.natCast_mul] using h
  cases negative
  · simpa [signed] using h'
  · simpa [signed, Int.neg_mul] using
      congrArg (fun x : Int => -x) h'

def normalize (n d : Int) : Option (Int × Nat) :=
  if d = 0 then none
  else
    let r := reduce n.natAbs d.natAbs
    some (signed (decide (n < 0) != decide (d < 0)) r.1, r.2)

-- Sign lemmas connect the wrapper's actual Boolean sign selection to Int.
private theorem signed_natAbs (negative : Bool) (m : Nat) :
    (signed negative m).natAbs = m := by
  cases negative <;> simp [signed]

private theorem signed_restore (z : Int) :
    signed (decide (z < 0)) z.natAbs = z := by
  by_cases h : z < 0
  · have ha : Int.ofNat z.natAbs = -z :=
      Int.ofNat_natAbs_of_nonpos (by omega)
    have hneg : -Int.ofNat z.natAbs = z := by
      rw [ha, Int.neg_neg]
    simpa [signed, h] using hneg
  · have ha : Int.ofNat z.natAbs = z :=
      Int.natAbs_of_nonneg (by omega)
    simpa [signed, h] using ha

private theorem signed_mul_signed (a b : Bool) (x y : Nat) :
    signed (a != b) x * signed b y = signed a x * Int.ofNat y := by
  cases a <;> cases b <;> simp [signed, Int.neg_mul, Int.mul_neg]

-- Rejection is exact (including 0/0); valid inputs always have a result.
theorem normalize_none_iff (n d : Int) :
    normalize n d = none ↔ d = 0 := by
  by_cases hd : d = 0 <;> simp [normalize, hd]

theorem normalize_exists (n d : Int) (hd : d ≠ 0) :
    ∃ rn : Int, ∃ rd : Nat, normalize n d = some (rn, rd) := by
  rw [normalize, if_neg hd]
  exact ⟨_, _, rfl⟩

-- This theorem is about the unchanged normalize function, not a second model.
-- Cross multiplication is exact equality over Int, not floating-point division.
theorem normalize_properties (n d rn : Int) (rd : Nat)
    (h : normalize n d = some (rn, rd)) :
    0 < rd ∧ rn * d = n * Int.ofNat rd ∧ Nat.gcd rn.natAbs rd = 1 := by
  have hd : d ≠ 0 := by
    intro hz
    simp [normalize, hz] at h
  have hpos : 0 < d.natAbs := Int.natAbs_pos.mpr hd
  let r := reduce n.natAbs d.natAbs
  let a : Bool := decide (n < 0)
  let b : Bool := decide (d < 0)
  have hp : (signed (a != b) r.1, r.2) = (rn, rd) := by
    apply Option.some.inj
    simpa only [normalize, if_neg hd] using h
  have hn : signed (a != b) r.1 = rn := congrArg Prod.fst hp
  have hr : r.2 = rd := congrArg Prod.snd hp
  rw [← hn, ← hr]
  refine ⟨denominator_positive n.natAbs d.natAbs hpos, ?_, ?_⟩
  · calc
      signed (a != b) r.1 * d =
          signed (a != b) r.1 * signed b d.natAbs :=
        congrArg (fun x : Int => signed (a != b) r.1 * x) (signed_restore d).symm
      _ = signed a r.1 * Int.ofNat d.natAbs :=
        signed_mul_signed a b r.1 d.natAbs
      _ = signed a n.natAbs * Int.ofNat r.2 :=
        preserves_signed_value a n.natAbs d.natAbs
      _ = n * Int.ofNat r.2 :=
        congrArg (fun x : Int => x * Int.ofNat r.2) (signed_restore n)
  · rw [signed_natAbs]
    exact reduced_coprime n.natAbs d.natAbs hpos

-- A canonical signed pair is a fixed point, including a zero numerator.
theorem normalize_fixed_of_coprime (n : Int) (d : Nat)
    (hd : 0 < d) (hc : Nat.gcd n.natAbs d = 1) :
    normalize n (Int.ofNat d) = some (n, d) := by
  have hnd : Int.ofNat d ≠ 0 := by
    intro hz
    have habs := congrArg Int.natAbs hz
    change d = 0 at habs
    omega
  have hb : decide (Int.ofNat d < 0) = false := by
    simp [Int.not_ofNat_neg]
  have hbit : (decide (n < 0) != decide (Int.ofNat d < 0)) =
      decide (n < 0) := by
    rw [hb]
    cases (decide (n < 0)) <;> rfl
  rw [normalize, if_neg hnd]
  change some (signed (decide (n < 0) != decide (Int.ofNat d < 0))
    (reduce n.natAbs d).1, (reduce n.natAbs d).2) = some (n, d)
  rw [hbit]
  simp only [reduce, hc, Nat.div_one, signed_restore]

theorem normalize_idempotent (n d rn : Int) (rd : Nat)
    (h : normalize n d = some (rn, rd)) :
    normalize rn (Int.ofNat rd) = some (rn, rd) := by
  obtain ⟨hpos, _, hc⟩ := normalize_properties n d rn rd h
  exact normalize_fixed_of_coprime rn rd hpos hc

-- Witnesses for every sign quadrant and the zero/nonzero guards.
example : normalize 6 8 = some (3, 4) := by decide
example : normalize (-6) 8 = some (-3, 4) := by decide
example : normalize 6 (-8) = some (-3, 4) := by decide
example : normalize 0 8 = some (0, 1) := by decide
example : normalize 0 0 = none := by decide
example : normalize (-3) 4 = some (-3, 4) := by decide

-- Deliberately false outcomes: wrong sign, nonpositive denominator,
-- unreduced pair, zero accepted, and non-idempotent normalization.
example : normalize 6 (-8) ≠ some (3, 4) := by decide
example : normalize 6 8 ≠ some (3, 0) := by decide
example : normalize 6 8 ≠ some (6, 8) := by decide
example : normalize 0 0 ≠ some (0, 1) := by decide
example : normalize (-3) 4 ≠ some (-6, 8) := by decide

-- Concrete witnesses of the intended valid case and the invalid denominator.
example : normalize (-6) (-8) = some (3, 4) := by decide
example : normalize 0 (-8) = some (0, 1) := by decide
example : normalize 7 0 = none := by decide
-- A changed numerator and a skipped GCD rule violate the intended properties.
example : (4 : Nat) * 8 ≠ 6 * 4 := by decide
example : Nat.gcd 6 8 ≠ 1 := by decide

end PhiFraction

private def emit (n d : Int) : IO Unit :=
  match PhiFraction.normalize n d with
  | none => IO.println s!"{n},{d},reject"
  | some (rn, rd) => IO.println s!"{n},{d},{rn},{rd}"

-- Match the bounded-output BigInt fixtures in check.mjs. Large inputs may
-- reduce to a value within the JavaScript 256-digit result cap.
def main : IO Unit := do
  for ni in List.range 65 do
    for di in List.range 65 do
      let n : Int := Int.ofNat ni - 32
      let d : Int := Int.ofNat di - 32
      emit n d
  let e : Int := 10 ^ 255
  let k : Int := e + 1
  for (n, d) in [(k, e), (-k, e), (k, -e), (-k, -e),
                 (e, -e), (e, 1), (1, -e), (0, -(10 * e)),
                 (10 * e, 10 * e), (e * k, -(e * e)),
                 (-(e * k), -(e * e)), (e, 0), (-e, 0)] do
    emit n d
