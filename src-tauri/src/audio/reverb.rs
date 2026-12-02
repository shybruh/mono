//! Stereo reverb on interleaved f32 at the device rate, after Jezar's
//! Freeverb (public domain): eight parallel damped comb filters into four
//! series allpasses per channel, the right channel's delays slightly longer
//! for width. One control, `amount` (0 = off): more of it means more wet
//! signal, a slightly bigger room and a little less dry, which is the
//! "slowed + reverb" sound at the top of the range.

const COMBS: [usize; 8] = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES: [usize; 4] = [556, 441, 341, 225];
/// Extra samples on the right channel's delays (at 44.1 kHz).
const SPREAD: usize = 23;
const INPUT_GAIN: f32 = 0.015;
const DAMP: f32 = 0.35;

struct Comb {
    buf: Vec<f32>,
    i: usize,
    store: f32,
}

impl Comb {
    fn new(len: usize) -> Self {
        Self { buf: vec![0.0; len.max(1)], i: 0, store: 0.0 }
    }

    #[inline]
    fn tick(&mut self, x: f32, feedback: f32, damp: f32) -> f32 {
        let y = self.buf[self.i];
        self.store = flush(y * (1.0 - damp) + self.store * damp);
        self.buf[self.i] = x + self.store * feedback;
        self.i = (self.i + 1) % self.buf.len();
        y
    }
}

struct Allpass {
    buf: Vec<f32>,
    i: usize,
}

impl Allpass {
    fn new(len: usize) -> Self {
        Self { buf: vec![0.0; len.max(1)], i: 0 }
    }

    #[inline]
    fn tick(&mut self, x: f32) -> f32 {
        let b = self.buf[self.i];
        self.buf[self.i] = flush(x + b * 0.5);
        self.i = (self.i + 1) % self.buf.len();
        b - x
    }
}

/// Very small values would otherwise decay into denormals, which are slow.
#[inline]
fn flush(x: f32) -> f32 {
    if x.abs() < 1e-18 {
        0.0
    } else {
        x
    }
}

struct Channel {
    combs: Vec<Comb>,
    allpasses: Vec<Allpass>,
}

impl Channel {
    fn new(sr: u32, spread: usize) -> Self {
        let scale = |n: usize| ((n + spread) as f64 * sr as f64 / 44_100.0).round() as usize;
        Self {
            combs: COMBS.iter().map(|&n| Comb::new(scale(n))).collect(),
            allpasses: ALLPASSES.iter().map(|&n| Allpass::new(scale(n))).collect(),
        }
    }

    #[inline]
    fn tick(&mut self, x: f32, feedback: f32) -> f32 {
        let mut y = 0.0;
        for c in &mut self.combs {
            y += c.tick(x, feedback, DAMP);
        }
        for a in &mut self.allpasses {
            y = a.tick(y);
        }
        y
    }
}

pub struct Reverb {
    sr: u32,
    amount: f32,
    l: Option<Channel>,
    r: Option<Channel>,
}

impl Reverb {
    pub fn new(sr: u32) -> Self {
        Self { sr, amount: 0.0, l: None, r: None }
    }

    /// `amount` 0..1. Buffers are only allocated while it's on.
    pub fn configure(&mut self, amount: f32, sr: u32) {
        let amount = amount.clamp(0.0, 1.0);
        if sr != self.sr || amount <= 0.0 {
            self.l = None;
            self.r = None;
        }
        self.sr = sr;
        self.amount = amount;
    }

    pub fn amount(&self) -> f32 {
        self.amount
    }

    /// Drops the tail, e.g. after a seek.
    pub fn reset(&mut self) {
        self.l = None;
        self.r = None;
    }

    pub fn process(&mut self, buf: &mut [f32]) {
        if self.amount <= 0.0 {
            return;
        }
        let sr = self.sr;
        let l = self.l.get_or_insert_with(|| Channel::new(sr, 0));
        let r = self.r.get_or_insert_with(|| Channel::new(sr, SPREAD));
        let a = self.amount;
        // Freeverb's room size 0.8 → 0.92 as the amount rises; wet up to 1,
        // dry down to 0.6.
        let feedback = 0.7 + 0.28 * (0.8 + 0.12 * a);
        let wet = a;
        let dry = 1.0 - 0.4 * a;
        for f in buf.chunks_exact_mut(2) {
            let input = (f[0] + f[1]) * INPUT_GAIN;
            let wl = l.tick(input, feedback);
            let wr = r.tick(input, feedback);
            f[0] = f[0] * dry + wl * wet;
            f[1] = f[1] * dry + wr * wet;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn off_leaves_audio_untouched() {
        let mut rv = Reverb::new(48_000);
        let mut buf = vec![0.5, -0.25, 0.1, 0.2];
        let before = buf.clone();
        rv.process(&mut buf);
        assert_eq!(buf, before);
    }

    #[test]
    fn impulse_rings_and_decays() {
        let mut rv = Reverb::new(48_000);
        rv.configure(1.0, 48_000);
        let secs = 4;
        let mut buf = vec![0.0f32; 48_000 * 2 * secs];
        buf[0] = 1.0;
        buf[1] = 1.0;
        rv.process(&mut buf);
        let energy = |s: &[f32]| s.iter().map(|x| x * x).sum::<f32>();
        let early = energy(&buf[48_000 / 10 * 2..48_000 * 2]);
        let late = energy(&buf[48_000 * 2 * (secs - 1)..]);
        assert!(early > 1e-4, "no tail: {early}");
        assert!(late < early / 100.0, "doesn't decay: early {early}, late {late}");
        assert!(buf.iter().all(|x| x.is_finite() && x.abs() < 2.0));
    }

    #[test]
    fn silence_stays_silent() {
        let mut rv = Reverb::new(44_100);
        rv.configure(0.7, 44_100);
        let mut buf = vec![0.0f32; 4096];
        rv.process(&mut buf);
        assert!(buf.iter().all(|&x| x == 0.0));
    }
}
