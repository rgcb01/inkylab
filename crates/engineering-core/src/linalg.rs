//! Solver lineal denso mínimo (real) — M14, primera porción (ADR-0015).
//!
//! Eliminación gaussiana con pivoteo parcial y equilibrado de filas, con
//! verificación explícita del resultado: pivote menor que
//! `PIVOT_TOLERANCE` (tras equilibrar) o residuo relativo mayor que
//! `RESIDUAL_TOLERANCE` es `Err(Singular)`, nunca un vector mostrado como
//! confiable (skill scientific-computing). Método directo: sin iteraciones
//! ni criterio de convergencia, determinista.
//!
//! Deliberadamente `pub(crate)` y mínimo: la infraestructura general de
//! sistemas de ecuaciones es M15, que podrá reemplazar este módulo (y el
//! equivalente complejo de `circuit/nodal.rs`) sin cambiar a quien lo usa.

/// Residuo relativo máximo `‖A·x − b‖∞ / (‖A‖∞·‖x‖∞ + ‖b‖∞)`. Para
/// sistemas bien planteados el pivoteo parcial da `≈ n·ε`; seis órdenes de
/// margen sin aceptar nunca un resultado sin sentido.
pub(crate) const RESIDUAL_TOLERANCE: f64 = 1e-9;

/// Pivote mínimo, relativo a 1 tras equilibrar cada fila por su entrada de
/// mayor magnitud. Un sistema singular de verdad da pivotes de orden `ε`
/// por redondeo, no exactamente cero.
pub(crate) const PIVOT_TOLERANCE: f64 = 1e-12;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Singular;

/// Resuelve `a · x = b` (cuadrado, denso). `a` tiene `b.len()` filas de
/// `b.len()` columnas.
pub(crate) fn solve_dense(a: &[Vec<f64>], b: &[f64]) -> Result<Vec<f64>, Singular> {
    let n = b.len();
    debug_assert!(a.len() == n && a.iter().all(|row| row.len() == n));
    if n == 0 {
        return Ok(Vec::new());
    }
    let mut m: Vec<Vec<f64>> = a.to_vec();
    let mut rhs: Vec<f64> = b.to_vec();
    for (row, r) in m.iter_mut().zip(rhs.iter_mut()) {
        let row_max = row.iter().fold(0.0_f64, |acc, v| acc.max(v.abs()));
        if row_max == 0.0 || !row_max.is_finite() {
            return Err(Singular);
        }
        for v in row.iter_mut() {
            *v /= row_max;
        }
        *r /= row_max;
    }

    for col in 0..n {
        let (pivot_row, pivot_mag) =
            (col..n)
                .map(|r| (r, m[r][col].abs()))
                .fold(
                    (col, -1.0),
                    |best, cur| if cur.1 > best.1 { cur } else { best },
                );
        if pivot_mag.is_nan() || pivot_mag <= PIVOT_TOLERANCE {
            return Err(Singular);
        }
        m.swap(col, pivot_row);
        rhs.swap(col, pivot_row);
        let pivot_values = m[col].clone();
        let pivot_rhs = rhs[col];
        for r in (col + 1)..n {
            let factor = m[r][col] / pivot_values[col];
            if factor == 0.0 {
                continue;
            }
            for (cell, &p) in m[r][col..].iter_mut().zip(&pivot_values[col..]) {
                *cell -= factor * p;
            }
            rhs[r] -= factor * pivot_rhs;
        }
    }

    let mut x = vec![0.0; n];
    for i in (0..n).rev() {
        let tail: f64 = ((i + 1)..n).map(|j| m[i][j] * x[j]).sum();
        x[i] = (rhs[i] - tail) / m[i][i];
        if !x[i].is_finite() {
            return Err(Singular);
        }
    }

    // Verificación contra el sistema ORIGINAL, sin equilibrar.
    let inf_norm = |v: &[f64]| v.iter().fold(0.0_f64, |acc, e| acc.max(e.abs()));
    let a_norm = a
        .iter()
        .map(|row| row.iter().map(|e| e.abs()).sum::<f64>())
        .fold(0.0_f64, f64::max);
    let residual = a
        .iter()
        .zip(b)
        .map(|(row, bi)| (row.iter().zip(&x).map(|(aij, xj)| aij * xj).sum::<f64>() - bi).abs())
        .fold(0.0_f64, f64::max);
    let scale = a_norm * inf_norm(&x) + inf_norm(b);
    if scale > 0.0 && residual / scale > RESIDUAL_TOLERANCE {
        return Err(Singular);
    }
    Ok(x)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64) {
        assert!((a - b).abs() <= 1e-12 * b.abs().max(1.0), "{a} ≠ {b}");
    }

    #[test]
    fn solves_a_known_3x3_system() {
        // x + y + z = 6, 2y + 5z = −4, 2x + 5y − z = 27 → (5, 3, −2)
        let a = vec![
            vec![1.0, 1.0, 1.0],
            vec![0.0, 2.0, 5.0],
            vec![2.0, 5.0, -1.0],
        ];
        let x = solve_dense(&a, &[6.0, -4.0, 27.0]).unwrap();
        close(x[0], 5.0);
        close(x[1], 3.0);
        close(x[2], -2.0);
    }

    #[test]
    fn needs_pivoting_when_the_first_diagonal_entry_is_zero() {
        let a = vec![vec![0.0, 1.0], vec![1.0, 0.0]];
        let x = solve_dense(&a, &[2.0, 3.0]).unwrap();
        close(x[0], 3.0);
        close(x[1], 2.0);
    }

    #[test]
    fn rejects_singular_and_zero_row_systems() {
        let dependent = vec![vec![1.0, 2.0], vec![2.0, 4.0]];
        assert_eq!(solve_dense(&dependent, &[1.0, 2.0]), Err(Singular));
        let zero_row = vec![vec![1.0, 0.0], vec![0.0, 0.0]];
        assert_eq!(solve_dense(&zero_row, &[1.0, 0.0]), Err(Singular));
    }

    #[test]
    fn row_scaling_keeps_mixed_magnitudes_accurate() {
        // Una ecuación en N, otra en N·m con brazos de km: equilibrar
        // filas evita que el umbral de pivote dependa de la escala.
        let a = vec![vec![1e-6, 1e-6], vec![3000.0, -1000.0]];
        let x = solve_dense(&a, &[2e-6, 0.0]).unwrap();
        close(x[0], 0.5);
        close(x[1], 1.5);
    }
}
