%% =========================================================================
%  C7.1 - FIR Wiener Filter Design for AR(1) Process in White Noise
%  =========================================================================
%  Problem Setup:
%    d(n) is an AR(1) process with autocorrelation r_d(k) = alpha^|k|
%    x(n) = d(n) + v(n), where v(n) is zero-mean white noise, variance = 1
%    Goal: Design a p-th order causal FIR Wiener filter to estimate d(n)
%
%  Key Equations:
%    Wiener-Hopf equation: R_x * h_opt = r_dx
%    R_x(i,j) = r_x(|i-j|) = alpha^|i-j| + sigma_v^2 * delta(i-j)
%    r_dx(k) = E[d(n)*x(n-k)] = r_d(k) = alpha^k,  k = 0,1,...,p-1
%    MMSE = r_d(0) - r_dx' * h_opt = 1 - r_dx' * h_opt
% =========================================================================

clc; clear; close all;

%% ===================== Part (a) =====================
%  Design a p-th order FIR Wiener filter to estimate d(n)
%  and evaluate the mean-square error.
%  We solve the Wiener-Hopf equation: R_x * h = r_dx
%  where:
%    R_x is the p x p Toeplitz autocorrelation matrix of x(n)
%    r_dx is the p x 1 cross-correlation vector between d(n) and x(n)
% ======================================================

fprintf('========================================\n');
fprintf('  C7.1 Part (a): FIR Wiener Filter\n');
fprintf('========================================\n\n');

sigma_v_sq = 1;         % White noise variance (assumed unit variance)
alpha = 0.8;            % AR(1) parameter for demonstration
p = 10;                 % Filter order for demonstration

% --- Build the autocorrelation matrix R_x (p x p) ---
% R_x is a Toeplitz matrix whose (i,j) entry is:
%   r_x(|i-j|) = alpha^|i-j| + sigma_v^2 * delta(i-j)
% The delta function adds sigma_v^2 only on the main diagonal,
% because v(n) is white noise (uncorrelated at different lags).
R_x = zeros(p, p);
for i = 1:p
    for j = 1:p
        R_x(i,j) = alpha^abs(i-j);       % Contribution from d(n)
        if i == j
            R_x(i,j) = R_x(i,j) + sigma_v_sq;  % Add noise on diagonal
        end
    end
end

% --- Build the cross-correlation vector r_dx (p x 1) ---
% r_dx(k) = E[d(n)*x(n-k)] = E[d(n)*(d(n-k)+v(n-k))]
%         = r_d(k) = alpha^k   (since d and v are uncorrelated)
% For a causal filter, k = 0, 1, ..., p-1
r_dx = alpha.^(0:p-1)';

% --- Solve the Wiener-Hopf equation for optimal filter coefficients ---
% R_x * h_opt = r_dx  =>  h_opt = R_x \ r_dx
h_opt = R_x \ r_dx;

% --- Compute the Minimum Mean-Square Error (MMSE) ---
% MMSE = r_d(0) - r_dx' * h_opt
% Since r_d(0) = alpha^0 = 1, we have: MMSE = 1 - r_dx' * h_opt
MMSE = 1 - r_dx' * h_opt;

fprintf('Parameters: alpha = %.1f, p = %d, sigma_v^2 = %.1f\n', alpha, p, sigma_v_sq);
fprintf('Optimal FIR Wiener filter coefficients h_opt:\n');
for k = 1:p
    fprintf('  h(%d) = %+.6f\n', k-1, h_opt(k));
end
fprintf('\nMinimum Mean-Square Error (MMSE) = %.6f\n\n', MMSE);

%% ===================== Part (b) =====================
%  With alpha = 0.8, evaluate the MSE for FIR filters of order p = 1 to 20.
%  Compare these errors to the causal Wiener filter (infinite-order).
%
%  The causal Wiener filter is the optimal filter with infinite taps.
%  As p increases, the FIR MSE should decrease and converge to the
%  causal Wiener filter MSE.
%
%  We approximate the causal Wiener filter MSE by using a very large
%  filter order (p = 200), since the infinite-order solution is the
%  limit of the FIR solution as p -> infinity.
% ======================================================

fprintf('========================================\n');
fprintf('  C7.1 Part (b): MSE vs Filter Order\n');
fprintf('========================================\n\n');

alpha = 0.8;
p_max = 20;              % Maximum FIR filter order to evaluate
MSE_fir = zeros(1, p_max);  % Store MSE for each order

% --- Compute MSE for each filter order p = 1, 2, ..., 20 ---
for p = 1:p_max
    % Build R_x matrix of size p x p
    R_x = zeros(p, p);
    for i = 1:p
        for j = 1:p
            R_x(i,j) = alpha^abs(i-j);
            if i == j
                R_x(i,j) = R_x(i,j) + sigma_v_sq;
            end
        end
    end
    
    % Build cross-correlation vector
    r_dx = alpha.^(0:p-1)';
    
    % Solve Wiener-Hopf and compute MSE
    h = R_x \ r_dx;
    MSE_fir(p) = 1 - r_dx' * h;
end

% --- Approximate the causal Wiener filter MSE (infinite-order limit) ---
% Using a very large order p = 200 as an approximation, because as
% p -> infinity, the FIR Wiener filter converges to the causal filter.
p_large = 200;
R_x_large = zeros(p_large);
for i = 1:p_large
    for j = 1:p_large
        R_x_large(i,j) = alpha^abs(i-j);
        if i == j
            R_x_large(i,j) = R_x_large(i,j) + sigma_v_sq;
        end
    end
end
r_dx_large = alpha.^(0:p_large-1)';
h_causal = R_x_large \ r_dx_large;
MSE_causal = 1 - r_dx_large' * h_causal;

% --- Display results ---
fprintf('FIR Wiener Filter MSE for alpha = %.1f:\n', alpha);
fprintf('------------------------------\n');
fprintf('  Order p  |   MSE\n');
fprintf('------------------------------\n');
for p = 1:p_max
    fprintf('    %2d     |  %.6f\n', p, MSE_fir(p));
end
fprintf('------------------------------\n');
fprintf('  Causal   |  %.6f  (approximated with p = %d)\n\n', MSE_causal, p_large);

% --- Explanation ---
% As the filter order p increases, the MSE decreases monotonically.
% This is expected because a higher-order filter has more degrees of
% freedom to minimize the error. The MSE converges rapidly to the
% causal Wiener filter MSE, indicating that even a relatively small
% filter order (around p = 5-10) captures most of the performance
% of the infinite-order causal Wiener filter.
% Beyond p ~ 10, there is diminishing improvement in MSE.

% --- Plot MSE vs Filter Order ---
figure('Name', 'C7.1(b): MSE vs Filter Order', 'NumberTitle', 'off');
plot(1:p_max, MSE_fir, 'bo-', 'LineWidth', 1.5, 'MarkerSize', 8, 'MarkerFaceColor', 'b');
hold on;
yline(MSE_causal, 'r--', 'LineWidth', 2);
hold off;
xlabel('Filter Order p', 'FontSize', 12);
ylabel('Mean-Square Error', 'FontSize', 12);
title('C7.1(b): MSE vs Filter Order (\alpha = 0.8)', 'FontSize', 14);
legend('FIR Wiener Filter MSE', ...
       sprintf('Causal Wiener Filter MSE \\approx %.4f', MSE_causal), ...
       'Location', 'northeast', 'FontSize', 11);
grid on;
set(gca, 'FontSize', 11);

fprintf('Observation:\n');
fprintf('  The FIR Wiener filter MSE decreases as p increases and\n');
fprintf('  converges to the causal Wiener filter MSE (%.6f).\n', MSE_causal);
fprintf('  Most of the gain is achieved by p = 5-10; beyond that,\n');
fprintf('  the improvement is marginal.\n\n');

%% ===================== Part (c) =====================
%  With p = 10, plot MSE versus alpha for alpha = 0.1, 0.2, ..., 0.9.
%
%  As alpha increases, the AR(1) process d(n) becomes more correlated
%  (smoother), which means the Wiener filter can predict/estimate it
%  better from noisy observations. Hence, MSE decreases with alpha.
%
%  At small alpha, d(n) is nearly white noise itself, making it very
%  hard to separate from the observation noise v(n). The MSE is close
%  to the raw noise level.
% ======================================================

fprintf('========================================\n');
fprintf('  C7.1 Part (c): MSE vs Alpha\n');
fprintf('========================================\n\n');

p = 10;                              % Fixed filter order
alpha_values = 0.1:0.1:0.9;          % Range of alpha values
MSE_alpha = zeros(size(alpha_values)); % Store MSE for each alpha

for idx = 1:length(alpha_values)
    a = alpha_values(idx);
    
    % Build R_x matrix for this alpha value
    R_x = zeros(p, p);
    for i = 1:p
        for j = 1:p
            R_x(i,j) = a^abs(i-j);
            if i == j
                R_x(i,j) = R_x(i,j) + sigma_v_sq;
            end
        end
    end
    
    % Build cross-correlation vector
    r_dx = a.^(0:p-1)';
    
    % Solve Wiener-Hopf and compute MSE
    h = R_x \ r_dx;
    MSE_alpha(idx) = 1 - r_dx' * h;
end

% --- Display results ---
fprintf('FIR Wiener Filter MSE for p = %d:\n', p);
fprintf('------------------------------\n');
fprintf('  Alpha    |   MSE\n');
fprintf('------------------------------\n');
for idx = 1:length(alpha_values)
    fprintf('   %.1f     |  %.6f\n', alpha_values(idx), MSE_alpha(idx));
end
fprintf('------------------------------\n\n');

% --- Plot MSE vs Alpha ---
figure('Name', 'C7.1(c): MSE vs Alpha', 'NumberTitle', 'off');
plot(alpha_values, MSE_alpha, 'rs-', 'LineWidth', 1.5, 'MarkerSize', 10, 'MarkerFaceColor', 'r');
xlabel('\alpha', 'FontSize', 14);
ylabel('Mean-Square Error', 'FontSize', 12);
title('C7.1(c): MSE vs \alpha (p = 10)', 'FontSize', 14);
grid on;
set(gca, 'FontSize', 11);

% --- Explanation ---
% As alpha increases from 0.1 to 0.9:
%   - The AR(1) signal d(n) becomes more correlated (longer memory).
%   - A correlated signal is more "predictable" and easier to separate
%     from uncorrelated white noise v(n).
%   - Therefore, the Wiener filter performs better (lower MSE) for
%     larger alpha values.
%
% At alpha close to 0 (e.g., 0.1):
%   - d(n) is nearly white noise, almost indistinguishable from v(n).
%   - The filter cannot effectively estimate d(n), resulting in high MSE.
%
% At alpha close to 1 (e.g., 0.9):
%   - d(n) is highly correlated, very different spectrally from white noise.
%   - The Wiener filter can efficiently suppress noise, yielding low MSE.

fprintf('Explanation:\n');
fprintf('  As alpha increases, d(n) becomes more correlated and spectrally\n');
fprintf('  distinct from white noise. The Wiener filter can better separate\n');
fprintf('  signal from noise, resulting in lower MSE.\n');
fprintf('  At small alpha, d(n) resembles white noise and is hard to\n');
fprintf('  estimate, leading to high MSE close to 1.\n');
fprintf('  At large alpha, d(n) is smooth and predictable, so the filter\n');
fprintf('  achieves much lower MSE.\n');