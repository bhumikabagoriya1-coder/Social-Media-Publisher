import React, { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

const makeChallenge = () => {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 1;
  return { a, b, answer: String(a + b) };
};

export default function Captcha({ onValidChange }) {
  const initial = useMemo(makeChallenge, []);
  const [challenge, setChallenge] = useState(initial);
  const [value, setValue] = useState('');

  const update = (next) => {
    setValue(next);
    onValidChange?.(next.trim() === challenge.answer);
  };

  const refresh = () => {
    setChallenge(makeChallenge());
    setValue('');
    onValidChange?.(false);
  };

  return (
    <div className="captchaBox">
      <div className="captchaHead">
        <span><ShieldCheck size={17}/> Security check</span>
        <button type="button" className="captchaRefresh" onClick={refresh} aria-label="Refresh captcha"><RefreshCw size={15}/></button>
      </div>
      <div className="captchaChallenge">
        <strong>{challenge.a} + {challenge.b} = ?</strong>
        <input
          inputMode="numeric"
          value={value}
          onChange={(e) => update(e.target.value)}
          placeholder="Answer"
          aria-label="Captcha answer"
        />
      </div>
    </div>
  );
}
