import { readProductData } from './readProductData';
import { mountRestock } from './mountRestock';

const product = readProductData();
if (product) {
  mountRestock(product);
}
