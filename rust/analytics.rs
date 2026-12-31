// WebAssembly helpers for the report's 7 × 15 completion heatmap.
#[no_mangle]
pub extern "C" fn allocate_words(len: u32) -> *mut u32 {
    Box::into_raw(vec![0u32; len as usize].into_boxed_slice()) as *mut u32
}

#[no_mangle]
pub unsafe extern "C" fn release_words(ptr: *mut u32, len: u32) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len as usize)));
}

#[no_mangle]
pub unsafe extern "C" fn count_heatmap(input: *const u32, len: u32, output: *mut u32) {
    let slots = std::slice::from_raw_parts(input, len as usize);
    let counts = std::slice::from_raw_parts_mut(output, 105);
    counts.fill(0);
    for &slot in slots {
        if slot < 105 {
            counts[slot as usize] += 1;
        }
    }
}
