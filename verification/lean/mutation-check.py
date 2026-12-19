"""Offline negative controls for Phi Q; use isolated copies, never edit checkout.

Usage from repository root: python3 verification/lean/mutation-check.py .
"""
import pathlib
import shutil
import subprocess
import sys
import tempfile

root = pathlib.Path(sys.argv[1]).resolve()
source = (root / 'docs/math.mjs').read_text(encoding='utf-8')
mutants = [
    ('omit denominator-sign normalization',
     'const g=gcd(n,d)*(d<0n?-1n:1n);', 'const g=gcd(n,d);',
     'positive-denominator'),
    ('invert numerator sign', 'this.n=bounded(n/g);', 'this.n=bounded(-n/g);',
     'cross-product-value'),
    ('skip gcd reduction', 'const g=gcd(n,d)*(d<0n?-1n:1n);',
     'const g=(d<0n?-1n:1n);', 'lowest-terms'),
    ('accept denominator zero', 'if (!d) throw Error("Không thể chia cho 0.");',
     'if (!d) { this.n=0n; this.d=1n; return; }', 'zero-denominator'),
    ('omit numerator cap', 'this.n=bounded(n/g);', 'this.n=n/g;',
     'digit-cap-numerator'),
    ('omit denominator cap', 'this.d=bounded(d/g);', 'this.d=d/g;',
     'digit-cap-denominator'),
]
cmd = ['node', 'verification/lean/check.mjs']
positive = subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=30)
assert positive.returncode == 0 and 'PASS: 4171 valid, 67 zero denominators' in positive.stdout, positive.stderr
print('PASS: unchanged production Q accepted (positive control)')
for name, old, new, expected in mutants:
    assert source.count(old) == 1, f'non-unique mutation site: {name}'
    with tempfile.TemporaryDirectory(prefix='phi-mutant-') as td:
        path = pathlib.Path(td)
        (path / 'docs').mkdir()
        (path / 'docs/math.mjs').write_text(source.replace(old, new, 1), encoding='utf-8')
        (path / 'verification/lean').mkdir(parents=True)
        shutil.copy2(root / 'verification/lean/check.mjs', path / 'verification/lean/check.mjs')
        out = subprocess.run(cmd, cwd=path, capture_output=True, text=True, timeout=30)
        assert out.returncode != 0, f'SURVIVED: {name}'
        # Test intended assertion, not a syntax/import/crash/timeout failure.
        assert 'AssertionError' in out.stderr and expected in out.stderr, (
            f'Wrong failure: {name}: {out.stderr}')
        print(f'KILLED: {name} -> {expected} (exit {out.returncode})')
print(f'PASS: {len(mutants)}/{len(mutants)} actual Q mutants killed; 0 survivors')
