//! Unidades y dimensiones (ADR-0007 §6, ADR-0010).
//!
//! Una magnitud es un valor en unidades SI coherentes más su dimensión: los
//! exponentes de las 7 dimensiones base (longitud, masa, tiempo, corriente,
//! temperatura, cantidad de sustancia, intensidad luminosa). Las unidades
//! que se escriben (`kΩ`, `mA`, `km/h`) se convierten a SI al leerlas; el
//! resultado se presenta en una unidad legible elegida aquí (`format`).
//! El valor guardado no depende de cómo se muestre.
//!
//! Fuera de esta porción: temperaturas con cero desplazado (°C, °F: hace
//! falta distinguir temperatura absoluta de diferencia), unidades elegidas
//! por el usuario para mostrar, unidades imperiales.

use std::fmt;

/// Exponentes de m, kg, s, A, K, mol, cd.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Hash)]
pub struct Dim(pub [i8; 7]);

const BASE_SYMBOLS: [&str; 7] = ["m", "kg", "s", "A", "K", "mol", "cd"];

impl Dim {
    pub const NONE: Dim = Dim([0; 7]);

    pub fn is_none(self) -> bool {
        self == Dim::NONE
    }

    pub fn times(self, o: Dim) -> Option<Dim> {
        self.zip(o, |a, b| a.checked_add(b))
    }

    pub fn per(self, o: Dim) -> Option<Dim> {
        self.zip(o, |a, b| a.checked_sub(b))
    }

    /// Potencia real: solo si cada exponente queda entero (`(m^2)^0.5` = m).
    pub fn pow(self, p: f64) -> Option<Dim> {
        let mut out = [0i8; 7];
        for (o, &d) in out.iter_mut().zip(self.0.iter()) {
            let x = f64::from(d) * p;
            let r = x.round();
            if (x - r).abs() > 1e-9 || r.abs() > 100.0 {
                return None;
            }
            *o = r as i8;
        }
        Some(Dim(out))
    }

    fn zip(self, o: Dim, f: impl Fn(i8, i8) -> Option<i8>) -> Option<Dim> {
        let mut out = [0i8; 7];
        for i in 0..7 {
            out[i] = f(self.0[i], o.0[i])?;
        }
        Some(Dim(out))
    }
}

/// Exponente en superíndice (`²`, `⁻¹`).
fn superscript(n: i8) -> String {
    const DIGITS: [char; 10] = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
    let mut s = String::new();
    if n < 0 {
        s.push('⁻');
    }
    for c in n.unsigned_abs().to_string().chars() {
        s.push(DIGITS[c.to_digit(10).unwrap() as usize]);
    }
    s
}

impl fmt::Display for Dim {
    /// Composición en unidades base: `kg·m²/s³`. Sin dimensión: `1`.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let part = |i: usize, e: i8| {
            if e == 1 {
                BASE_SYMBOLS[i].to_string()
            } else {
                format!("{}{}", BASE_SYMBOLS[i], superscript(e))
            }
        };
        // Orden habitual: kg, m, s, A, K, mol, cd.
        let order = [1, 0, 2, 3, 4, 5, 6];
        let num: Vec<String> = order
            .iter()
            .filter(|&&i| self.0[i] > 0)
            .map(|&i| part(i, self.0[i]))
            .collect();
        let den: Vec<String> = order
            .iter()
            .filter(|&&i| self.0[i] < 0)
            .map(|&i| part(i, -self.0[i]))
            .collect();
        let num = if num.is_empty() {
            "1".to_string()
        } else {
            num.join("·")
        };
        if den.is_empty() {
            f.write_str(&num)
        } else if den.len() == 1 {
            write!(f, "{num}/{}", den[0])
        } else {
            // Más de un factor en el denominador: sin paréntesis,
            // "kg·m²/s³·A" se lee como (kg·m²/s³)·A (A en el numerador),
            // no como la dimensión real (A también dividiendo).
            write!(f, "{num}/({})", den.join("·"))
        }
    }
}

/// Valor SI + dimensión.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Quantity {
    pub value: f64,
    pub dim: Dim,
}

impl Quantity {
    pub fn number(value: f64) -> Self {
        Self {
            value,
            dim: Dim::NONE,
        }
    }
}

const fn d(m: i8, kg: i8, s: i8, a: i8, k: i8, mol: i8, cd: i8) -> Dim {
    Dim([m, kg, s, a, k, mol, cd])
}

/// Una unidad con nombre: su factor a SI, su dimensión y si admite
/// prefijos del SI.
struct Unit {
    symbol: &'static str,
    factor: f64,
    dim: Dim,
    prefixable: bool,
}

const fn u(symbol: &'static str, factor: f64, dim: Dim, prefixable: bool) -> Unit {
    Unit {
        symbol,
        factor,
        dim,
        prefixable,
    }
}

const UNITS: &[Unit] = &[
    // Base (kg se escribe con el prefijo k sobre g).
    u("m", 1.0, d(1, 0, 0, 0, 0, 0, 0), true),
    u("g", 1e-3, d(0, 1, 0, 0, 0, 0, 0), true),
    u("s", 1.0, d(0, 0, 1, 0, 0, 0, 0), true),
    u("A", 1.0, d(0, 0, 0, 1, 0, 0, 0), true),
    u("K", 1.0, d(0, 0, 0, 0, 1, 0, 0), true),
    u("mol", 1.0, d(0, 0, 0, 0, 0, 1, 0), true),
    u("cd", 1.0, d(0, 0, 0, 0, 0, 0, 1), true),
    // Derivadas con nombre.
    u("Hz", 1.0, d(0, 0, -1, 0, 0, 0, 0), true),
    u("N", 1.0, d(1, 1, -2, 0, 0, 0, 0), true),
    u("Pa", 1.0, d(-1, 1, -2, 0, 0, 0, 0), true),
    u("J", 1.0, d(2, 1, -2, 0, 0, 0, 0), true),
    u("W", 1.0, d(2, 1, -3, 0, 0, 0, 0), true),
    u("C", 1.0, d(0, 0, 1, 1, 0, 0, 0), true),
    u("V", 1.0, d(2, 1, -3, -1, 0, 0, 0), true),
    u("F", 1.0, d(-2, -1, 4, 2, 0, 0, 0), true),
    u("Ω", 1.0, d(2, 1, -3, -2, 0, 0, 0), true),
    u("ohm", 1.0, d(2, 1, -3, -2, 0, 0, 0), true),
    u("S", 1.0, d(-2, -1, 3, 2, 0, 0, 0), true),
    u("Wb", 1.0, d(2, 1, -2, -1, 0, 0, 0), true),
    u("T", 1.0, d(0, 1, -2, -1, 0, 0, 0), true),
    u("H", 1.0, d(2, 1, -2, -2, 0, 0, 0), true),
    // Fuera del SI de uso común.
    u("min", 60.0, d(0, 0, 1, 0, 0, 0, 0), false),
    u("h", 3600.0, d(0, 0, 1, 0, 0, 0, 0), false),
    u("L", 1e-3, d(3, 0, 0, 0, 0, 0, 0), true),
    u("bar", 1e5, d(-1, 1, -2, 0, 0, 0, 0), true),
    u("eV", 1.602_176_634e-19, d(2, 1, -2, 0, 0, 0, 0), true),
    u("rad", 1.0, Dim::NONE, false),
    u("deg", std::f64::consts::PI / 180.0, Dim::NONE, false),
];

/// Prefijos del SI (el de dos letras primero: `da` antes que `d`).
const PREFIXES: &[(&str, f64)] = &[
    ("da", 1e1),
    ("Y", 1e24),
    ("Z", 1e21),
    ("E", 1e18),
    ("P", 1e15),
    ("T", 1e12),
    ("G", 1e9),
    ("M", 1e6),
    ("k", 1e3),
    ("h", 1e2),
    ("d", 1e-1),
    ("c", 1e-2),
    ("m", 1e-3),
    ("µ", 1e-6),
    ("μ", 1e-6),
    ("u", 1e-6),
    ("n", 1e-9),
    ("p", 1e-12),
    ("f", 1e-15),
    ("a", 1e-18),
];

/// Normaliza variantes tipográficas: el signo de ohmio (U+2126) es Ω.
fn normalize(name: &str) -> String {
    name.replace('\u{2126}', "Ω")
}

/// La magnitud de una unidad escrita (`kΩ` = 1000 Ω), si existe. Primero
/// el nombre exacto (`min`, `mol`, `Pa`), luego prefijo + unidad.
pub fn unit(name: &str) -> Option<Quantity> {
    let name = normalize(name);
    if let Some(un) = UNITS.iter().find(|x| x.symbol == name) {
        return Some(Quantity {
            value: un.factor,
            dim: un.dim,
        });
    }
    for (p, f) in PREFIXES {
        if let Some(rest) = name.strip_prefix(p) {
            if let Some(un) = UNITS.iter().find(|x| x.symbol == rest && x.prefixable) {
                return Some(Quantity {
                    value: f * un.factor,
                    dim: un.dim,
                });
            }
        }
    }
    None
}

pub fn is_unit(name: &str) -> bool {
    unit(name).is_some()
}

/// Unidades con nombre para mostrar un resultado de esa dimensión.
const DISPLAY: &[(&str, Dim)] = &[
    ("m", d(1, 0, 0, 0, 0, 0, 0)),
    ("g", d(0, 1, 0, 0, 0, 0, 0)),
    ("s", d(0, 0, 1, 0, 0, 0, 0)),
    ("A", d(0, 0, 0, 1, 0, 0, 0)),
    ("K", d(0, 0, 0, 0, 1, 0, 0)),
    ("mol", d(0, 0, 0, 0, 0, 1, 0)),
    ("cd", d(0, 0, 0, 0, 0, 0, 1)),
    ("Hz", d(0, 0, -1, 0, 0, 0, 0)),
    ("N", d(1, 1, -2, 0, 0, 0, 0)),
    ("Pa", d(-1, 1, -2, 0, 0, 0, 0)),
    ("J", d(2, 1, -2, 0, 0, 0, 0)),
    ("W", d(2, 1, -3, 0, 0, 0, 0)),
    ("C", d(0, 0, 1, 1, 0, 0, 0)),
    ("V", d(2, 1, -3, -1, 0, 0, 0)),
    ("F", d(-2, -1, 4, 2, 0, 0, 0)),
    ("Ω", d(2, 1, -3, -2, 0, 0, 0)),
    ("S", d(-2, -1, 3, 2, 0, 0, 0)),
    ("Wb", d(2, 1, -2, -1, 0, 0, 0)),
    ("T", d(0, 1, -2, -1, 0, 0, 0)),
    ("H", d(2, 1, -2, -2, 0, 0, 0)),
];

/// Prefijos de ingeniería (potencias de 1000) para mostrar.
const ENGINEERING: &[(&str, i32)] = &[
    ("T", 12),
    ("G", 9),
    ("M", 6),
    ("k", 3),
    ("", 0),
    ("m", -3),
    ("µ", -6),
    ("n", -9),
    ("p", -12),
];

/// Presenta una magnitud: (valor en la unidad mostrada, unidad). Una
/// dimensión con nombre usa su unidad con el prefijo de ingeniería que deja
/// la mantisa entre 1 y 1000 (el segundo no lleva prefijos mayores: «ks»
/// no se usa); el resto, la composición en unidades base SI.
pub fn format(q: Quantity) -> (f64, String) {
    if q.dim.is_none() {
        return (q.value, String::new());
    }
    let Some((symbol, _)) = DISPLAY.iter().find(|(_, dm)| *dm == q.dim) else {
        return (q.value, q.dim.to_string());
    };
    // La masa se muestra con prefijos sobre g (el valor SI está en kg).
    let base = if *symbol == "g" {
        q.value * 1e3
    } else {
        q.value
    };
    with_engineering_prefix(base, symbol)
}

/// Mantisa entre 1 y 1000 con el prefijo de ingeniería que corresponde,
/// antepuesto al símbolo.
fn with_engineering_prefix(base: f64, symbol: &str) -> (f64, String) {
    let abs = base.abs();
    if abs == 0.0 || !abs.is_finite() {
        return (base, symbol.to_string());
    }
    let exp3 = ((abs.log10() / 3.0).floor() as i32) * 3;
    // Segundos: solo submúltiplos (ms, µs…); 3600 s se queda en s.
    let allowed = |e: i32| !(symbol == "s" && e > 0);
    let (p, e) = ENGINEERING
        .iter()
        .filter(|(_, e)| allowed(*e) && *e <= exp3)
        .max_by_key(|(_, e)| *e)
        .copied()
        .unwrap_or(ENGINEERING[ENGINEERING.len() - 1]);
    (base / 10f64.powi(e), format!("{p}{symbol}"))
}

/// Momento de una fuerza: dimensión de energía (`kg·m²/s²`), pero se
/// muestra en N·m, nunca en J — `format` elegiría J porque no sabe que la
/// magnitud es un momento (M14, ADR-0015). El prefijo va sobre el newton
/// ("kN·m", convención de estática). `None` si `q` no tiene esa dimensión.
pub fn format_moment(q: Quantity) -> Option<(f64, String)> {
    if q.dim != d(2, 1, -2, 0, 0, 0, 0) {
        return None;
    }
    Some(with_engineering_prefix(q.value, "N·m"))
}

/// Carga distribuida (fuerza por unidad de largo, `kg/s²`): se muestra en
/// N/m con el prefijo sobre el newton ("kN/m"), nunca en unidades base ni
/// como "N/m" de tensión superficial sin prefijo (M14, ADR-0015). `None`
/// si `q` no tiene esa dimensión.
pub fn format_line_load(q: Quantity) -> Option<(f64, String)> {
    if q.dim != d(0, 1, -2, 0, 0, 0, 0) {
        return None;
    }
    Some(with_engineering_prefix(q.value, "N/m"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_loads_are_shown_in_newtons_per_metre() {
        let npm = unit("N").unwrap().dim.per(unit("m").unwrap().dim).unwrap();
        assert_eq!(
            format_line_load(Quantity { value: 2500.0, dim: npm }),
            Some((2.5, "kN/m".to_string()))
        );
        assert_eq!(format_line_load(Quantity { value: 1.0, dim: unit("N").unwrap().dim }), None);
    }

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() <= 1e-9 * b.abs().max(1.0)
    }

    #[test]
    fn moments_are_shown_in_newton_metres_with_the_prefix_on_the_newton() {
        let nm = unit("N").unwrap().dim.times(unit("m").unwrap().dim).unwrap();
        assert_eq!(
            format_moment(Quantity { value: 2500.0, dim: nm }),
            Some((2.5, "kN·m".to_string()))
        );
        assert_eq!(
            format_moment(Quantity { value: -0.004, dim: nm }),
            Some((-4.0, "mN·m".to_string()))
        );
        assert_eq!(format_moment(Quantity { value: 1.0, dim: unit("N").unwrap().dim }), None);
    }

    #[test]
    fn units_and_prefixes_convert_to_si() {
        let k_ohm = unit("kΩ").unwrap();
        assert!(close(k_ohm.value, 1000.0));
        assert_eq!(k_ohm.dim, unit("Ω").unwrap().dim);
        assert!(close(unit("mA").unwrap().value, 1e-3));
        assert!(close(unit("µs").unwrap().value, 1e-6));
        assert!(close(unit("us").unwrap().value, 1e-6));
        assert!(close(unit("kg").unwrap().value, 1.0));
        assert!(close(unit("mg").unwrap().value, 1e-6));
        assert!(close(unit("km").unwrap().value, 1000.0));
        assert!(close(unit("hPa").unwrap().value, 100.0));
        assert!(close(unit("mL").unwrap().value, 1e-6));
        assert!(close(unit("min").unwrap().value, 60.0));
        assert!(close(unit("h").unwrap().value, 3600.0));
        // El signo de ohmio (U+2126) vale lo mismo que Ω.
        assert_eq!(unit("k\u{2126}"), unit("kΩ"));
        assert!(unit("kmin").is_none(), "min no admite prefijos");
        assert!(unit("xyz").is_none());
        // Nombre exacto antes que prefijo: «mol», no milli-«ol».
        assert!(close(unit("mmol").unwrap().value, 1e-3));
        assert!(close(unit("cd").unwrap().value, 1.0));
    }

    #[test]
    fn dimensions_compose() {
        let v = unit("V").unwrap().dim;
        let a = unit("A").unwrap().dim;
        assert_eq!(v.per(a), Some(unit("Ω").unwrap().dim));
        assert_eq!(v.times(a), Some(unit("W").unwrap().dim));
        let m2 = unit("m").unwrap().dim.pow(2.0).unwrap();
        assert_eq!(m2.pow(0.5), Some(unit("m").unwrap().dim));
        assert_eq!(unit("m").unwrap().dim.pow(0.5), None);
    }

    #[test]
    fn display_picks_a_named_unit_and_an_engineering_prefix() {
        let q = |v: f64, name: &str| Quantity {
            value: v,
            dim: unit(name).unwrap().dim,
        };
        let f = |q: Quantity| {
            let (v, u) = format(q);
            (
                format!("{:.6}", v)
                    .trim_end_matches('0')
                    .trim_end_matches('.')
                    .to_string(),
                u,
            )
        };
        assert_eq!(f(q(11.75, "V")), ("11.75".into(), "V".into()));
        assert_eq!(f(q(0.029375, "W")), ("29.375".into(), "mW".into()));
        assert_eq!(f(q(4700.0, "Ω")), ("4.7".into(), "kΩ".into()));
        assert_eq!(f(q(0.0025, "A")), ("2.5".into(), "mA".into()));
        assert_eq!(f(q(735.75, "N")), ("735.75".into(), "N".into()));
        assert_eq!(f(q(0.075, "kg")), ("75".into(), "g".into()));
        assert_eq!(f(q(75.0, "kg")), ("75".into(), "kg".into()));
        assert_eq!(f(q(3600.0, "s")), ("3600".into(), "s".into()));
        assert_eq!(f(q(0.002, "s")), ("2".into(), "ms".into()));
        // Sin unidad con nombre: composición en unidades base.
        let accel = Quantity {
            value: 9.81,
            dim: d(1, 0, -2, 0, 0, 0, 0),
        };
        assert_eq!(format(accel).1, "m/s²");
        let speed = Quantity {
            value: 1.0,
            dim: d(1, 0, -1, 0, 0, 0, 0),
        };
        assert_eq!(format(speed).1, "m/s");
        assert_eq!(Dim(d(2, 1, -3, 0, 0, 0, 0).0).to_string(), "kg·m²/s³");
        assert_eq!(format(Quantity::number(3.0)), (3.0, String::new()));
    }

    #[test]
    fn a_denominator_with_more_than_one_factor_is_parenthesized() {
        // Bug real: "kg·m²/s³·A" se lee como (kg·m²/s³)·A — A en el
        // numerador — en vez de la dimensión real (A también dividiendo).
        // Encontrado verificando el inspector en la app nativa.
        assert_eq!(unit("V").unwrap().dim.to_string(), "kg·m²/(s³·A)");
        assert_eq!(unit("Ω").unwrap().dim.to_string(), "kg·m²/(s³·A²)");
        // Un solo factor en el denominador: sin paréntesis.
        assert_eq!(unit("Hz").unwrap().dim.to_string(), "1/s");
        assert_eq!(unit("W").unwrap().dim.to_string(), "kg·m²/s³");
    }
}
