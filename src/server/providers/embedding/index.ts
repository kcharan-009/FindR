import { LocalEmbeddingProvider } from './local';
import type { EmbeddingProvider } from './types';

export type { EmbeddingProvider } from './types';

let instance: LocalEmbeddingProvider | undefined;

export function getEmbeddings(): LocalEmbeddingProvider & EmbeddingProvider {
  instance ??= new LocalEmbeddingProvider();
  return instance;
}
