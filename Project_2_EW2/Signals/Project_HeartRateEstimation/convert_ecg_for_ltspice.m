%% Convert ECG MAT file to LTspice format

clear;
clc;

% Load ECG file
load('E3.mat');   % change to E2.mat or E3.mat later

% Your signal variable is E1
signal = E3;

% Normalize to 1 mV
signal = signal ./ max(abs(signal));
signal = signal * 1e-3;

% Sampling frequency (typical ECG)
Fs = 500;

% Time vector
t = (0:length(signal)-1)/Fs;

% Combine time and signal
data = [t' signal'];

% Export file for LTspice
writematrix(data,'E3.txt','Delimiter','tab');

disp('ECG converted successfully for LTspice')