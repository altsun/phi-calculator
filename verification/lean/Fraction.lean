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

-- Concrete witnesses of the intended valid case and the invalid denominator.
example : normalize (-6) (-8) = some (3, 4) := by decide
example : normalize 0 (-8) = some (0, 1) := by decide
example : normalize 7 0 = none := by decide
-- A changed numerator and a skipped GCD rule violate the intended properties.
example : (4 : Nat) * 8 ≠ 6 * 4 := by decide
example : Nat.gcd 6 8 ≠ 1 := by decide

end PhiFraction

def main : IO Unit := do
  for ni in List.range 65 do
    for di in List.range 65 do
      let n : Int := Int.ofNat ni - 32
      let d : Int := Int.ofNat di - 32
      match PhiFraction.normalize n d with
      | none => IO.println s!"{n},{d},reject"
      | some (rn, rd) => IO.println s!"{n},{d},{rn},{rd}"
