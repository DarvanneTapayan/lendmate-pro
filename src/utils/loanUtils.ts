import { differenceInDays, parseISO } from 'date-fns';

export const calculateLoanDetails = (amount: number, rate: number, startDate: string, schedule: string, targetDate: Date = new Date()) => {
  try {
    const start = parseISO(startDate);
    const daysPassed = Math.max(0, differenceInDays(targetDate, start));
    
    let periodDays = 30;
    if (schedule === 'daily') periodDays = 1;
    if (schedule === 'weekly') periodDays = 7;
    if (schedule === '15-days') periodDays = 15;
    if (schedule === 'monthly') periodDays = 30;

    const periods = 1 + Math.floor(daysPassed / periodDays);
    const interestPerPeriod = amount * (rate / 100);
    const totalInterest = interestPerPeriod * periods;
    const totalDue = amount + totalInterest;

    return {
      daysPassed,
      periods,
      interestPerPeriod,
      totalInterest,
      totalDue
    };
  } catch (err) {
    return {
      daysPassed: 0,
      periods: 1,
      interestPerPeriod: amount * (rate / 100),
      totalInterest: amount * (rate / 100),
      totalDue: amount + (amount * (rate / 100))
    };
  }
};
