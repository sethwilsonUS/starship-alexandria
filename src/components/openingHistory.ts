const key = 'starship-alexandria-opening';
let seen = false;

export function hasSeenOpening() {
  try {
    return seen || localStorage.getItem(key) === 'seen';
  } catch {
    return seen;
  }
}

export function rememberOpening() {
  seen = true;
  try {
    localStorage.setItem(key, 'seen');
  } catch {
    // Temporary play remembers a skip for this document only.
  }
}
