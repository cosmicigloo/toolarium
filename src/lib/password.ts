export const PASSPHRASE_WORDS = [
  "amber", "anchor", "apple", "april", "arrow", "atlas", "aurora", "autumn", "bacon", "badge", "bagel", "bamboo",
  "banana", "beacon", "berry", "bicycle", "biscuit", "blanket", "blossom", "bluebird", "breeze", "bridge", "bright",
  "bronze", "bubble", "bucket", "buffalo", "butter", "cabin", "cactus", "camera", "candle", "canyon", "caramel",
  "castle", "cedar", "cello", "cherry", "chicken", "cinnamon", "circle", "citrus", "clover", "cobalt", "cocoa",
  "comet", "compass", "copper", "coral", "cosmic", "cotton", "crater", "crimson", "crystal", "cupcake", "daisy",
  "dolphin", "donut", "dragon", "dream", "eagle", "ember", "emerald", "falcon", "feather", "fiddle", "firefly",
  "flamingo", "flannel", "florist", "forest", "fossil", "fountain", "frost", "galaxy", "garden", "garlic", "gecko",
  "ginger", "glacier", "glitter", "gopher", "granite", "grape", "gravity", "guitar", "harbor", "hazel", "honey",
  "horizon", "humble", "iceberg", "igloo", "indigo", "island", "ivory", "jacket", "jaguar", "jasmine", "jelly",
  "jigsaw", "jungle", "kayak", "kernel", "kettle", "kiwi", "koala", "lagoon", "lantern", "lattice", "lava", "lemon",
  "leopard", "lilac", "lily", "linen", "lobster", "lotus", "lunar", "magnet", "mango", "maple", "marble", "meadow",
  "melon", "meteor", "mint", "mirror", "monsoon", "moon", "mosaic", "mountain", "muffin", "nectar", "nebula", "noodle",
  "north", "nova", "nutmeg", "oasis", "ocean", "olive", "onyx", "opal", "orange", "orbit", "orchid", "otter",
  "oyster", "panda", "papaya", "parrot", "peach", "peanut", "pearl", "pebble", "pelican", "pepper", "petal", "piano",
  "pigeon", "pinecone", "pixel", "planet", "plum", "pocket", "polar", "pollen", "poodle", "poppy", "prairie",
  "pretzel", "prism", "puffin", "pumpkin", "quartz", "quasar", "quill", "rabbit", "raccoon", "radish", "rainbow",
  "raven", "ribbon", "river", "robot", "rocket", "rooster", "ruby", "saddle", "saffron", "sage", "salmon", "sapphire",
  "saturn", "scarlet", "shadow", "shell", "sherbet", "silver", "snowflake", "solar", "sparrow", "spiral", "spruce",
  "squirrel", "star", "starlight", "strawberry", "summit", "sunflower", "sunset", "surf", "swallow", "sycamore",
  "tangerine", "temple", "thunder", "tiger", "timber", "toffee", "tomato", "topaz", "tornado", "tortoise", "toucan",
  "treasure", "tulip", "tundra", "turtle", "twilight", "umbrella", "unicorn", "valley", "vanilla", "velvet", "violet",
  "voyage", "walnut", "walrus", "waterfall", "willow", "window", "winter", "wizard", "wombat", "wonder", "yogurt",
  "zebra", "zephyr", "zinnia",
];

export const PASSWORD_SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/";

export type PasswordOptions = {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
};

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 20,
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};

export function cryptoRandomInt(max: number): number {
  if (max <= 0) throw new Error("max must be positive");
  if (max === 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) throw new Error("Secure random numbers are not available in this browser.");
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buffer = new Uint32Array(1);
  for (let attempt = 0; attempt < 64; attempt += 1) {
    cryptoObj.getRandomValues(buffer);
    if (buffer[0] < limit) return buffer[0] % max;
  }
  // Astronomically unlikely fallback.
  return buffer[0] % max;
}

function filterAmbiguous(chars: string): string {
  return chars.replace(/[Il1O0o]/g, "");
}

export function getCharacterPools(options: PasswordOptions): string[] {
  const pools: string[] = [];
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const numbers = "0123456789";
  const symbols = PASSWORD_SYMBOLS;
  const pick = (value: string) => (options.excludeAmbiguous ? filterAmbiguous(value) : value);
  if (options.lowercase) pools.push(pick(lower));
  if (options.uppercase) pools.push(pick(upper));
  if (options.numbers) pools.push(pick(numbers));
  if (options.symbols) pools.push(pick(symbols));
  return pools.filter((pool) => pool.length > 0);
}

export function getPoolSize(options: PasswordOptions): number {
  return getCharacterPools(options).reduce((total, pool) => total + pool.length, 0);
}

export function generatePassword(options: PasswordOptions): string {
  const pools = getCharacterPools(options);
  if (pools.length === 0) throw new Error("Select at least one character type.");
  const length = Math.max(4, Math.min(128, Math.round(options.length)));
  const all = pools.join("");
  const chars: string[] = [];

  // Guarantee one character from every selected pool (then fill the rest).
  for (const pool of pools) {
    if (chars.length < length) chars.push(pool[cryptoRandomInt(pool.length)]);
  }
  while (chars.length < length) chars.push(all[cryptoRandomInt(all.length)]);

  // Fisher–Yates shuffle with cryptographic randomness.
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export type PassphraseOptions = {
  wordCount: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
};

export const DEFAULT_PASSPHRASE_OPTIONS: PassphraseOptions = {
  wordCount: 5,
  separator: "-",
  capitalize: true,
  includeNumber: true,
};

export function generatePassphrase(options: PassphraseOptions): string {
  const count = Math.max(3, Math.min(10, Math.round(options.wordCount)));
  const words: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const word = PASSPHRASE_WORDS[cryptoRandomInt(PASSPHRASE_WORDS.length)];
    words.push(options.capitalize ? word[0].toUpperCase() + word.slice(1) : word);
  }
  if (options.includeNumber) {
    const index = cryptoRandomInt(words.length);
    words[index] = `${words[index]}${cryptoRandomInt(90) + 10}`;
  }
  return words.join(options.separator);
}

export function passwordEntropyBits(options: PasswordOptions): number {
  const pool = getPoolSize(options);
  const length = Math.max(4, Math.min(128, Math.round(options.length)));
  if (pool <= 1) return 0;
  return length * Math.log2(pool);
}

export function passphraseEntropyBits(options: PassphraseOptions): number {
  const count = Math.max(3, Math.min(10, Math.round(options.wordCount)));
  return count * Math.log2(PASSPHRASE_WORDS.length) + (options.includeNumber ? Math.log2(90) : 0);
}

export type StrengthInfo = {
  label: string;
  tone: "danger" | "warning" | "cosmic" | "success";
  percent: number;
  description: string;
};

export function strengthFromEntropy(bits: number): StrengthInfo {
  if (bits < 40) {
    return { label: "Weak", tone: "danger", percent: Math.max(8, (bits / 100) * 100), description: "Too easy to guess — add length and variety." };
  }
  if (bits < 60) {
    return { label: "Fair", tone: "warning", percent: (bits / 100) * 100, description: "Okay for low-risk accounts; stronger is better." };
  }
  if (bits < 80) {
    return { label: "Good", tone: "cosmic", percent: (bits / 100) * 100, description: "A solid password for most accounts." };
  }
  if (bits < 110) {
    return { label: "Strong", tone: "success", percent: Math.min(100, (bits / 100) * 100), description: "Great strength against offline guessing." };
  }
  return { label: "Excellent", tone: "success", percent: 100, description: "Very strong — perfect for password managers." };
}
