declare global {
  interface Navigator {
    deviceMemory?: number;
  }
}

/**
 * Performance utilities for mobile optimization
 */

/**
 * Detect if device is mobile/tablet
 */
export const isMobileDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // Check user agent
  const userAgent = navigator.userAgent.toLowerCase();
  const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  
  // Check touch support
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  
  // Check screen size
  const isSmallScreen = window.innerWidth < 768;
  
  return isMobileUA || (hasTouch && isSmallScreen);
};

/**
 * Get device performance tier
 */
export const getPerformanceTier = (): 'low' | 'medium' | 'high' => {
  if (typeof window === 'undefined') return 'medium';
  
  // Check hardware concurrency (CPU cores)
  const cores = navigator.hardwareConcurrency || 4;
  
  // Check memory (if available)
  const memory = navigator.deviceMemory || 4;
  
  // Check if mobile
  const mobile = isMobileDevice();
  
  if (mobile) {
    if (cores >= 8 && memory >= 6) return 'high';
    if (cores >= 4 && memory >= 4) return 'medium';
    return 'low';
  }
  
  // Desktop
  if (cores >= 8 && memory >= 8) return 'high';
  if (cores >= 4) return 'medium';
  return 'low';
};

/**
 * Throttle function calls
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (this: ThisParameterType<T>, ...args: Parameters<T>) => void {
  let inThrottle: boolean;
  let lastResult: ReturnType<T>;

  return function (this: ThisParameterType<T>, ...args: Parameters<T>): void {
    if (!inThrottle) {
      inThrottle = true;
      lastResult = func.apply(this, args);
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * Debounce function calls
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (this: ThisParameterType<T>, ...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return function (this: ThisParameterType<T>, ...args: Parameters<T>): void {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

/**
 * Request animation frame throttle
 */
export function rafThrottle<T extends (...args: unknown[]) => unknown>(
  func: T
): (this: ThisParameterType<T>, ...args: Parameters<T>) => void {
  let rafId: number | null = null;

  return function (this: ThisParameterType<T>, ...args: Parameters<T>): void {
    if (rafId !== null) return;
    
    rafId = requestAnimationFrame(() => {
      func.apply(this, args);
      rafId = null;
    });
  };
}

/**
 * Performance settings based on device tier
 */
export const getPerformanceSettings = () => {
  const tier = getPerformanceTier();
  const mobile = isMobileDevice();

  return {
    // Animation settings
    enableAnimations: tier !== 'low',
    enableHeavyAnimations: tier === 'high' && !mobile,
    enableParticles: tier === 'high',
    
    // Update intervals (ms)
    gpsUpdateInterval: mobile ? 2000 : 1000,
    mapUpdateInterval: mobile ? 1000 : 500,
    uiUpdateInterval: mobile ? 500 : 250,
    
    // Visual settings
    enableBlur: tier !== 'low',
    enableGlow: tier !== 'low',
    enableShadows: tier === 'high',
    maxConcurrentAnimations: tier === 'low' ? 3 : tier === 'medium' ? 6 : 10,
    
    // Map settings
    maxMarkers: tier === 'low' ? 10 : tier === 'medium' ? 20 : 50,
    enableMarkerAnimations: tier !== 'low',
    
    // Other
    enableHaptics: mobile,
    tier,
    mobile,
  };
};

/**
 * Check if reduced motion is preferred
 */
export const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};
