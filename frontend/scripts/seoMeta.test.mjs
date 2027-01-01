import { describe, it, expect } from 'vitest';
import { BLOG_POSTS } from '../src/data/blogPosts.ts';

// Search results cut text off past these lengths (and site audits flag it).
describe('blog metadata length', () => {
  it('keeps every description at 160 characters or fewer', () => {
    expect(BLOG_POSTS.filter((p) => p.metaDesc.length > 160).map((p) => `${p.metaDesc.length} ${p.slug}`)).toEqual([]);
  });

  it('keeps every title at 70 characters or fewer', () => {
    expect(BLOG_POSTS.filter((p) => p.seoTitle.length > 70).map((p) => `${p.seoTitle.length} ${p.slug}`)).toEqual([]);
  });
});
