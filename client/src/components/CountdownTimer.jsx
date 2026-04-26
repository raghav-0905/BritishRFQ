import React, { useState, useEffect } from 'react';

/**
 * CountdownTimer — live countdown to a target timestamp.
 * Displays HH:MM:SS. Shows "Closed" when expired.
 */
export default function CountdownTimer({ targetTime, label, compact = false }) {
  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft(targetTime));

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft(targetTime));
    }, 1000);

    return () => clearInterval(interval);
  }, [targetTime]);

  if (timeLeft.expired) {
    return (
      <span className={`text-slate-500 ${compact ? 'text-xs' : 'text-sm'} font-medium`}>
        Closed
      </span>
    );
  }

  const urgency = timeLeft.totalSeconds < 300 ? 'text-rose-400' :
                   timeLeft.totalSeconds < 900 ? 'text-amber-400' :
                   'text-accent-cyan';

  if (compact) {
    return (
      <span className={`font-mono text-sm font-semibold ${urgency}`}>
        {timeLeft.hours.toString().padStart(2, '0')}:{timeLeft.minutes.toString().padStart(2, '0')}:{timeLeft.seconds.toString().padStart(2, '0')}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center">
      {label && <span className="text-xs text-slate-500 mb-1">{label}</span>}
      <div className="flex items-center gap-1">
        <TimeBlock value={timeLeft.hours} unit="h" urgency={urgency} />
        <span className={`${urgency} font-bold text-lg`}>:</span>
        <TimeBlock value={timeLeft.minutes} unit="m" urgency={urgency} />
        <span className={`${urgency} font-bold text-lg`}>:</span>
        <TimeBlock value={timeLeft.seconds} unit="s" urgency={urgency} />
      </div>
      {timeLeft.days > 0 && (
        <span className="text-xs text-slate-500 mt-1">+{timeLeft.days}d</span>
      )}
    </div>
  );
}

function TimeBlock({ value, unit, urgency }) {
  return (
    <div className="flex flex-col items-center">
      <span className={`font-mono text-xl font-bold ${urgency}`}>
        {value.toString().padStart(2, '0')}
      </span>
      <span className="text-[10px] text-slate-600 uppercase">{unit}</span>
    </div>
  );
}

function calculateTimeLeft(targetTime) {
  const now = new Date();
  const target = new Date(targetTime);
  const diff = target - now;

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0, expired: true };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, totalSeconds, expired: false };
}
