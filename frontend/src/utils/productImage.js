const CATEGORY_IMAGE_MAP = {
  'for her': '/images/products/for-her.jpg',
  'for him': '/images/products/for-him.jpg',
  unisex: '/images/products/unisex.jpg',
  'perfume oils': '/images/products/perfume-oil.jpg',
  'body mists': '/images/products/body-mist.jpg',
  'gift sets': '/images/products/gift-set.jpg'
};

export function getFallbackProductImage(product) {
  const key = product?.category_name?.toLowerCase().trim() || '';
  return CATEGORY_IMAGE_MAP[key] || '/images/products/unisex.jpg';
}

export function resolveProductImage(product) {
  const raw = (product?.image_url || '').trim();
  if (!raw || raw.includes('bing.com/images/search')) {
    return getFallbackProductImage(product);
  }
  return raw;
}
