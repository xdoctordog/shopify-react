
import { createRoot } from 'react-dom/client';
import RingBuilder from './RingBuilder.jsx';

document.querySelectorAll('.rb-react-root').forEach((el) => {
  const dataEl = document.getElementById(`ring-builder-data-${el.dataset.blockId}`);

  if (!dataEl) { return; }

    try {
      const data = JSON.parse(dataEl.textContent);
      createRoot(el).render(<RingBuilder data={data} heading={el.dataset.heading} />);
    } catch (error) {
      console.error('RingBuilder: Failed to parse JSON data', error);
    }
});
