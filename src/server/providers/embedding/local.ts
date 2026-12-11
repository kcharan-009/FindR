import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import type { EmbeddingProvider } from './types';

const MODEL = 'Xenova/all-MiniLM-L6-v2';

export class LocalEmbeddingProvider implements EmbeddingProvider {
  readonly model = MODEL;
  readonly dimensions = 384;
  private extractor?: Promise<FeatureExtractionPipeline>;

  private load(): Promise<FeatureExtractionPipeline> {
    // Loaded once, on first use. A failed load is retried on the next call.
    this.extractor ??= pipeline('feature-extraction', MODEL, { dtype: 'q8' }).catch((error) => {
      this.extractor = undefined;
      throw error;
    });
    return this.extractor;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const output = await extractor(texts, { pooling: 'mean', normalize: true });
    return output.tolist() as number[][];
  }

  /** Counts tokens the way the model does, so chunks fit its 256-token window. */
  async tokenCounter(): Promise<(text: string) => number> {
    const { tokenizer } = await this.load();
    return (text) => tokenizer.encode(text, { add_special_tokens: false }).length;
  }
}
