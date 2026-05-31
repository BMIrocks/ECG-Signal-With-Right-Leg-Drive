#include <Arduino.h>

// ─── Configuration ───────────────────────────────────────────
#define ADC_PIN        34
#define SAMPLE_RATE    1000        // Hz — must match your signal BW
#define DC_BIAS        2048.0f     // ADC midpoint (12-bit = 0–4095)

// ─── HPF Coefficients (0.05 Hz cutoff, Fs=1000 Hz) ──────────
// First-order HPF: y[n] = alpha*(y[n-1] + x[n] - x[n-1])
// alpha = tau/(tau+T), tau=1/(2*pi*fc), T=1/Fs
// fc=0.05Hz → tau=3183.1s... use double-precision
// Better: use second-order cascade

// 2nd order Butterworth HPF at 0.5 Hz, Fs=1000 Hz
// Generated via bilinear transform
struct Biquad {
  float b0, b1, b2;   // numerator
  float a1, a2;       // denominator (a0 normalized to 1)
  float x1, x2;       // input delay
  float y1, y2;       // output delay
};

// HPF 0.5 Hz Butterworth (use Python/MATLAB to generate exact coeffs)
// scipy.signal.butter(2, 0.5/500, btype='high') → these approx values:
Biquad hpf = {
  .b0 =  0.99968f,
  .b1 = -1.99937f,
  .b2 =  0.99968f,
  .a1 = -1.99937f,
  .a2 =  0.99874f,
  .x1 = 0, .x2 = 0,
  .y1 = 0, .y2 = 0
};

// ─── Notch Filter: 50 Hz, Higher Order ───────────────────────
// Implemented as TWO cascaded biquad notches at 50 Hz
// scipy.signal.iirnotch(50, Q=30, fs=1000)
// Then cascade twice for higher order (steeper rejection)

struct NotchStage {
  Biquad bq;
};

// 50 Hz notch, Q=30, Fs=1000 (cascade 2 for 4th order effect)
Biquad notch1 = {
  .b0 =  0.99506f,
  .b1 = -1.90211f,    // = -2*cos(2*pi*50/1000)
  .b2 =  0.99506f,
  .a1 = -1.90211f,
  .a2 =  0.99013f,
  .x1 = 0, .x2 = 0,
  .y1 = 0, .y2 = 0
};

Biquad notch2 = notch1;  // Second cascaded stage (same coeffs)

// Optional 60 Hz notch if needed
Biquad notch60 = {
  .b0 =  0.99506f,
  .b1 = -1.80902f,    // -2*cos(2*pi*60/1000)
  .b2 =  0.99506f,
  .a1 = -1.80902f,
  .a2 =  0.99013f,
  .x1 = 0, .x2 = 0,
  .y1 = 0, .y2 = 0
};

// ─── Biquad Processing Function ──────────────────────────────
float processBiquad(Biquad &f, float x) {
  float y = f.b0*x + f.b1*f.x1 + f.b2*f.x2
              - f.a1*f.y1 - f.a2*f.y2;
  f.x2 = f.x1;  f.x1 = x;
  f.y2 = f.y1;  f.y1 = y;
  return y;
}

// ─── Precise Timer for Sampling ──────────────────────────────
hw_timer_t *timer = NULL;
volatile bool sampleReady = false;
volatile uint16_t rawSample = 0;

void IRAM_ATTR onTimer() {
  rawSample = analogRead(ADC_PIN);
  sampleReady = true;
}

// ─── Setup ───────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  analogReadResolution(12);              // 12-bit ADC
  analogSetAttenuation(ADC_11db);        // 0–3.3V range
  analogSetPinAttenuation(ADC_PIN, ADC_11db);

  // Timer: fires every 1ms = 1000 Hz sample rate
  timer = timerBegin(0, 80, true);       // 80MHz/80 = 1MHz tick
  timerAttachInterrupt(timer, &onTimer, true);
  timerAlarmWrite(timer, 1000, true);    // 1000 ticks = 1ms
  timerAlarmEnable(timer);
}

// ─── Main Loop ───────────────────────────────────────────────
void loop() {
  if (!sampleReady) return;
  sampleReady = false;

  // 1. Convert ADC → float, remove DC bias
  float sample = (float)rawSample - DC_BIAS;

  // 2. HPF (removes baseline wander < 0.5 Hz)
  float hpfOut = processBiquad(hpf, sample);

  // 3. Notch filter cascade (50 Hz, 4th order effective)
  float notchOut = processBiquad(notch1, hpfOut);
         notchOut = processBiquad(notch2, notchOut);

  // Optional: 60 Hz notch
  // notchOut = processBiquad(notch60, notchOut);

  // 4. Output — send over Serial Plotter or UART to PC
  Serial.println(notchOut);

  // OR: store in buffer for further processing
}