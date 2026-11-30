//! M10.3a — datos tabulares tipados, independientes del editor.
//! Los valores originales son la fuente; los valores SI son derivados.

use crate::units::{self, Quantity};
use std::collections::HashSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DecimalSeparator {
    Dot,
    Comma,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ColumnKind {
    Text,
    Number {
        unit: String,
        decimal: DecimalSeparator,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Column {
    pub id: String,
    pub label: String,
    pub kind: ColumnKind,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Cell {
    Missing,
    Text(String),
    Number(Quantity),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DatasetError {
    EmptyColumns,
    InvalidColumnId(usize),
    DuplicateColumnId(usize),
    UnknownUnit(usize),
    WrongWidth(usize),
    InvalidNumber { row: usize, column: usize },
    OutOfRange { row: usize, column: usize },
}

/// Diagnósticos 1-based. Un error impide entregar un dataset parcialmente
/// válido. No se interpreta una celda vacía como cero.
pub fn validate(columns: &[Column], rows: &[Vec<String>]) -> Result<Vec<Vec<Cell>>, DatasetError> {
    if columns.is_empty() {
        return Err(DatasetError::EmptyColumns);
    }
    let mut ids = HashSet::new();
    let mut factors = Vec::with_capacity(columns.len());
    for (index, column) in columns.iter().enumerate() {
        let number = index + 1;
        if column.id.trim().is_empty() || column.id.trim() != column.id {
            return Err(DatasetError::InvalidColumnId(number));
        }
        if !ids.insert(column.id.as_str()) {
            return Err(DatasetError::DuplicateColumnId(number));
        }
        let factor = match &column.kind {
            ColumnKind::Text => Quantity::number(1.0),
            ColumnKind::Number { unit, .. } if unit.is_empty() || unit == "1" => {
                Quantity::number(1.0)
            }
            ColumnKind::Number { unit, .. } => {
                units::unit(unit).ok_or(DatasetError::UnknownUnit(number))?
            }
        };
        factors.push(factor);
    }

    rows.iter()
        .enumerate()
        .map(|(r, row)| {
            if row.len() != columns.len() {
                return Err(DatasetError::WrongWidth(r + 1));
            }
            row.iter()
                .zip(columns.iter().zip(&factors))
                .enumerate()
                .map(|(c, (raw, (column, factor)))| {
                    if raw.trim().is_empty() {
                        return Ok(Cell::Missing);
                    }
                    match &column.kind {
                        ColumnKind::Text => Ok(Cell::Text(raw.clone())),
                        ColumnKind::Number { decimal, .. } => {
                            let value =
                                parse_number(raw, *decimal).ok_or(DatasetError::InvalidNumber {
                                    row: r + 1,
                                    column: c + 1,
                                })?;
                            let si = value * factor.value;
                            if !si.is_finite() || (si == 0.0 && value != 0.0) {
                                return Err(DatasetError::OutOfRange {
                                    row: r + 1,
                                    column: c + 1,
                                });
                            }
                            Ok(Cell::Number(Quantity {
                                value: si,
                                dim: factor.dim,
                            }))
                        }
                    }
                })
                .collect()
        })
        .collect()
}

fn parse_number(raw: &str, decimal: DecimalSeparator) -> Option<f64> {
    let raw = raw.trim();
    let normalized = match decimal {
        DecimalSeparator::Dot if !raw.contains(',') => raw.to_owned(),
        DecimalSeparator::Comma if !raw.contains('.') => raw.replace(',', "."),
        _ => return None,
    };
    let value = normalized.parse::<f64>().ok()?;
    // No aceptar NaN, infinito ni un valor que desapareció por underflow.
    let significand = normalized.split(['e', 'E']).next()?;
    let nonzero = significand.bytes().any(|byte| matches!(byte, b'1'..=b'9'));
    if !value.is_finite() || (value == 0.0 && nonzero) {
        return None;
    }
    Some(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn numeric(id: &str, unit: &str, decimal: DecimalSeparator) -> Column {
        Column {
            id: id.into(),
            label: id.into(),
            kind: ColumnKind::Number {
                unit: unit.into(),
                decimal,
            },
        }
    }

    #[test]
    fn prefixed_units_use_shared_si_engine() {
        let columns = [
            numeric("i", "mA", DecimalSeparator::Comma),
            numeric("r", "kΩ", DecimalSeparator::Dot),
        ];
        let rows = vec![vec!["2,5".into(), "4.7".into()]];
        let result = validate(&columns, &rows).unwrap();
        assert_eq!(
            result[0][0],
            Cell::Number(Quantity {
                value: 2.5e-3,
                dim: units::unit("A").unwrap().dim,
            })
        );
        assert_eq!(
            result[0][1],
            Cell::Number(Quantity {
                value: 4700.0,
                dim: units::unit("Ω").unwrap().dim,
            })
        );
        assert_eq!(rows[0][0], "2,5");
    }

    #[test]
    fn missing_is_not_zero_and_text_is_preserved() {
        let columns = [
            Column {
                id: "name".into(),
                label: "Name".into(),
                kind: ColumnKind::Text,
            },
            numeric("v", "V", DecimalSeparator::Dot),
        ];
        let rows = vec![
            vec![" Sample 01 ".into(), "".into()],
            vec!["Sample 02".into(), "0".into()],
        ];
        let result = validate(&columns, &rows).unwrap();
        assert_eq!(result[0][0], Cell::Text(" Sample 01 ".into()));
        assert_eq!(result[0][1], Cell::Missing);
        assert_eq!(
            result[1][1],
            Cell::Number(Quantity {
                value: 0.0,
                dim: units::unit("V").unwrap().dim,
            })
        );
    }

    #[test]
    fn explicit_decimal_policy_and_scientific_notation() {
        assert_eq!(
            parse_number("1,25e-3", DecimalSeparator::Comma),
            Some(0.00125)
        );
        assert_eq!(
            parse_number("1.25e-3", DecimalSeparator::Dot),
            Some(0.00125)
        );
        for raw in [
            "1,234.5", "1.234,5", "1 234", "NaN", "inf", "=2+2", "1e999", "1e-999",
        ] {
            assert_eq!(parse_number(raw, DecimalSeparator::Dot), None);
            assert_eq!(parse_number(raw, DecimalSeparator::Comma), None);
        }
        assert_eq!(parse_number("1,25", DecimalSeparator::Dot), None);
        assert_eq!(parse_number("1.25", DecimalSeparator::Comma), None);
    }

    #[test]
    fn rejects_unknown_units_and_duplicate_ids() {
        assert_eq!(
            validate(&[numeric("v", "not_a_unit", DecimalSeparator::Dot)], &[]),
            Err(DatasetError::UnknownUnit(1))
        );
        let column = numeric("v", "V", DecimalSeparator::Dot);
        assert_eq!(
            validate(&[column.clone(), column], &[]),
            Err(DatasetError::DuplicateColumnId(2))
        );
    }

    #[test]
    fn diagnostics_have_row_and_column() {
        let columns = [numeric("v", "V", DecimalSeparator::Dot)];
        assert_eq!(
            validate(&columns, &[vec!["1".into()], vec!["bad".into()]]),
            Err(DatasetError::InvalidNumber { row: 2, column: 1 })
        );
        assert_eq!(
            validate(&columns, &[vec![]]),
            Err(DatasetError::WrongWidth(1))
        );
    }

    #[test]
    fn rejects_conversion_overflow() {
        let columns = [numeric("r", "kΩ", DecimalSeparator::Dot)];
        assert_eq!(
            validate(&columns, &[vec!["1e308".into()]]),
            Err(DatasetError::OutOfRange { row: 1, column: 1 })
        );
    }
}
