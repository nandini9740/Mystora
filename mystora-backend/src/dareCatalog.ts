export const dareCatalog = {
  'talking-potato-ad':
    'Write a funny two-line advertisement for a talking potato!',
  'talking-shoes':
    'Imagine your shoes can talk. What would they complain about?',
  'lazy-superhero-slogan':
    'Create a funny slogan for a lazy superhero.',
  'cat-and-robot':
    'Write a two-line conversation between a cat and a robot.',
  'invisible-sunglasses':
    'Describe how you would sell invisible sunglasses.',
  'flying-elephant':
    'Invent a funny name for a flying elephant.',
  'magical-banana-ad':
    'Write a short advertisement for a magical banana.',
  'living-school-bag':
    'Imagine your school bag is alive. What would it say?',
} as const;

export type DareId = keyof typeof dareCatalog;

export function isDareId(value: string): value is DareId {
  return Object.prototype.hasOwnProperty.call(dareCatalog, value);
}
