import { createRoot } from 'react-dom/client';
import { Countdown } from './Countdown';
import './countdown.css';

const mounts = document.querySelectorAll<HTMLElement>('.countdown-mount');

mounts.forEach((el) => {
  createRoot(el).render(
    <Countdown
      targetDate={el.dataset.targetDate}
      label={el.dataset.label}
    />
  );
});
