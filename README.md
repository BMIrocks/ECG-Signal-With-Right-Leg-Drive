# Analog Front-End (AFE) for ECG Signal Acquisition

**Authors:** Het Selarka & Shrenil Patel

## Project Overview
This repository details the hardware design, mathematical derivations, and breadboard implementation of a low-noise Electrocardiogram (ECG) analog front-end. 

The human heart generates weak electrical signals (typically 0.5 to 5 mV) that are easily corrupted by 50 Hz power-line interference and muscle movement artifacts. Our objective was to design an analog signal chain that heavily filters out this noise, achieving a Common-Mode Rejection Ratio (CMRR) greater than 110 dB. The final output is a clean analog signal (within +/- 500 mV) that can be directly read by a 12-bit ADC on modern microcontrollers like the ESP32 or Arduino.

## Hardware Architecture
The system operates on a dual +/- 3.3V power supply and is built in a modular signal chain consisting of four main stages:

### 1. Electrode Interface
* We use standard Ag/AgCl sensing electrodes.
* They are placed in the standard Einthoven Lead II configuration (Right Arm, Left Arm, Right Leg).
* This specific setup provides strong visibility of the QRS complex.
* Conductive gel and proper skin preparation using isopropyl alcohol are mandatory to lower skin-electrode impedance and prevent low-frequency signal distortion.

### 2. Instrumentation Amplifier (INA128)
* Standard difference op-amps fail in ECG applications due to resistor mismatches.
* We utilize the INA128 IC because its internal laser-trimmed resistors provide an inherent CMRR of approximately 80 dB.
* The gain is set to roughly 54 using a single 470-ohm external resistor. This scales the millivolt-level heartbeat up without clipping the +/- 3.3V power rails.

### 3. Right Leg Drive (RLD) Circuit
* The human body acts like an antenna, actively picking up 50 Hz mains hum.
* We extract this common-mode noise from the center tap of the INA128 gain resistors, invert it using a TLC2272 op-amp, and feed it back into the patient's right leg.
* This active negative feedback loop adds about 30 dB of CMRR, bringing the total system CMRR to over 110 dB.

### 4. Analog Filter Chain
* **Sallen-Key Low-Pass Filter:** Built with a TL072 JFET-input op-amp. We designed it with a cutoff frequency of ~159 Hz (40 dB/decade roll-off) to strip out high-frequency electromagnetic interference and skeletal muscle (EMG) noise.
* **Twin-T Notch Filter:** Built with a TLC2272 op-amp and tightly tuned to create a sharp transmission null exactly at 50 Hz (India's mains frequency). We set the quality factor (Q) to ~3.25. This ensures it kills the power-line hum without destroying the adjacent 40 Hz and 60 Hz frequencies critical to the QRS complex.

## Digital Post-Processing
* The conditioned analog signal is digitized using an ESP32.
* We apply a 0.5 Hz to 100 Hz digital bandpass filter and a 49 Hz to 51 Hz digital band-stop filter using zero-phase filtering (filtfilt) to prevent phase distortion.
* An adaptive peak detection algorithm isolates the R-peaks to calculate the continuous heart rate.

## Live Testing & Validation
* During live human testing, the P wave, QRS complex, and T wave were all explicitly visible on the oscilloscope.
* The calculated heart rate consistently matched a commercial Fitbit Versa 2 reference device within a 2 to 3 BPM margin of error.
* There was zero perceptible 50 Hz mains hum in the final output waveform.

## Hardware Prototyping Notes & Pitfalls
If you are replicating this circuit on a breadboard, read these troubleshooting notes:

* **TLC2272 ESD Vulnerability:** The TLC2272 CMOS op-amps have incredibly thin gate oxides and are fragile. We destroyed multiple units (roughly a 1-in-3 failure rate) via electrostatic discharge and hot-swapping. Always turn off the power supply before touching the chips, use 100 nF decoupling capacitors across the pins, and wear an anti-static wrist strap.
* **Do not use a discrete INA:** Before adopting the INA128, we attempted to build an instrumentation amplifier from three individual TL072 chips. The 1% tolerance of standard breadboard resistors resulted in a miserable CMRR of less than 60 dB. The dedicated INA128 IC is absolutely required for biopotential applications because its internal resistors are matched to better than 0.01%.
