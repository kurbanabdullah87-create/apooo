// Public reference-rate arithmetic. Amounts are never persisted by this module.
#[no_mangle]
pub extern "C" fn cross_rate(base: f64, quote: f64) -> f64 {
    if !base.is_finite() || !quote.is_finite() || base <= 0.0 || quote <= 0.0 {
        return 0.0;
    }
    let rate = quote / base;
    if rate.is_finite() && rate > 0.0 { rate } else { 0.0 }
}
