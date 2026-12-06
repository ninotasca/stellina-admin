import { useEffect, useState } from 'react'
import { bookingBusinessDay } from './booking-workflow'

export function useBookingBusinessDay() {
  const [day, setDay] = useState(() => bookingBusinessDay().getTime())
  useEffect(() => {
    function refresh() {
      setDay(bookingBusinessDay().getTime())
    }
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return day
}
