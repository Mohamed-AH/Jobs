// Stand-in for the Anthropic SDK in the browser preview, where the AI reader is off.
export default class Anthropic {
  constructor() { throw new Error('The AI reader is off in the preview.'); }
}
