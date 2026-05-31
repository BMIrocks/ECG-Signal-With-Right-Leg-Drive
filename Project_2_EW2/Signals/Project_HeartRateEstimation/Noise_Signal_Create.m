%% Generate noise signal (E2 - E1) for LTspice

clear;
clc;

% Load both signals
load('E1.mat');   % clean ECG
load('E2.mat');   % noisy ECG

% Assign variables (adjust if names differ)
ecg_clean = E1;
ecg_noisy = E2;

% Ensure same length
N = min(length(ecg_clean), length(ecg_noisy));
ecg_clean = ecg_clean(1:N);
ecg_noisy = ecg_noisy(1:N);

% Extract noise
noise = ecg_noisy - ecg_clean;

% Normalize (optional but recommended)
noise = noise ./ max(abs(noise));
noise = noise * 1e-3;   % scale to 1 mV

% Sampling frequency
Fs = 500;

% Time vector
t = (0:N-1)/Fs;

% Combine time and signal
data = [t' noise'];

% Export for LTspice
writematrix(data, 'Noise.txt', 'Delimiter', 'tab');

disp('Noise signal (E2 - E1) exported successfully for LTspice');