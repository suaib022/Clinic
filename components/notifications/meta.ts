interface NotificationMeta {
  icon: string;
  color: string;
  bg: string;
  badgeText: string;
}

export function getNotificationMeta(type: string): NotificationMeta {
  switch (type) {
    case 'suggestion':
    case 'queue_suggestion':
      return {
        icon: 'bi-lightbulb-fill',
        color: '#d97706',
        bg: '#fef3c7',
        badgeText: 'Queue Suggestion',
      };
    case 'doctor_delay':
      return {
        icon: 'bi-clock-history',
        color: '#b45309',
        bg: '#fef3c7',
        badgeText: 'Doctor Delay',
      };
    case 'session_paused':
      return {
        icon: 'bi-pause-circle-fill',
        color: '#b45309',
        bg: '#fef3c7',
        badgeText: 'Doctor Break',
      };
    case 'session_resumed':
      return {
        icon: 'bi-play-circle-fill',
        color: '#059669',
        bg: '#d1fae5',
        badgeText: 'Queue Resumed',
      };
    case 'no_show':
      return {
        icon: 'bi-person-x-fill',
        color: '#dc2626',
        bg: '#fee2e2',
        badgeText: 'Marked Absent',
      };
    case 'checked_in':
      return {
        icon: 'bi-check-circle-fill',
        color: '#1B2978',
        bg: '#DDE6F7',
        badgeText: 'Checked In',
      };
    case 'doctor_cancellation':
      return {
        icon: 'bi-calendar-x-fill',
        color: '#dc2626',
        bg: '#fee2e2',
        badgeText: 'Cancelled',
      };
    case 'called':
      return {
        icon: 'bi-megaphone-fill',
        color: '#059669',
        bg: '#d1fae5',
        badgeText: 'Chamber Call',
      };
    case 'next':
    case 'near_turn':
      return {
        icon: 'bi-hourglass-split',
        color: '#2563eb',
        bg: '#dbeafe',
        badgeText: 'Queue Turn',
      };
    case 'session_started':
      return {
        icon: 'bi-door-open-fill',
        color: '#1B2978',
        bg: '#DDE6F7',
        badgeText: 'Session Started',
      };
    case 'eta_changed':
      return {
        icon: 'bi-clock-history',
        color: '#4f46e5',
        bg: '#e0e7ff',
        badgeText: 'Time Update',
      };
    case 'patient_waiting':
      return { icon: 'bi-person-fill-exclamation', color: '#b45309', bg: '#fef3c7', badgeText: 'Patient Waiting' };
    case 'session_ended':
      return { icon: 'bi-door-closed-fill', color: '#1B2978', bg: '#DDE6F7', badgeText: 'Session Ended' };
    case 'rebooked':
      return { icon: 'bi-calendar-check-fill', color: '#059669', bg: '#d1fae5', badgeText: 'Rebooked' };
    case 'refund_processed':
      return { icon: 'bi-cash-coin', color: '#059669', bg: '#d1fae5', badgeText: 'Refund' };
    case 'lab_report_ready':
      return { icon: 'bi-file-earmark-medical-fill', color: '#2563eb', bg: '#dbeafe', badgeText: 'Lab Report' };
    case 'booking_confirmed':
      return { icon: 'bi-calendar-check-fill', color: '#059669', bg: '#d1fae5', badgeText: 'Booked' };
    case 'new_booking':
      return { icon: 'bi-calendar-plus-fill', color: '#1B2978', bg: '#DDE6F7', badgeText: 'New Booking' };
    case 'appointment_cancelled':
      return { icon: 'bi-calendar-x-fill', color: '#dc2626', bg: '#fee2e2', badgeText: 'Cancelled' };
    case 'appointment_rescheduled':
      return { icon: 'bi-calendar-week-fill', color: '#b45309', bg: '#fef3c7', badgeText: 'Rescheduled' };
    case 'appointment_hold':
      return { icon: 'bi-pause-circle-fill', color: '#b45309', bg: '#fef3c7', badgeText: 'On Hold' };
    case 'appointment_reopened':
      return { icon: 'bi-arrow-repeat', color: '#1B2978', bg: '#DDE6F7', badgeText: 'Reopened' };
    case 'consultation_done':
      return { icon: 'bi-clipboard2-check-fill', color: '#2563eb', bg: '#dbeafe', badgeText: 'Consultation' };
    case 'visit_completed':
      return { icon: 'bi-check2-circle', color: '#059669', bg: '#d1fae5', badgeText: 'Completed' };
    case 'feedback_request':
      return { icon: 'bi-star-fill', color: '#d97706', bg: '#fef3c7', badgeText: 'Review' };
    case 'lab_called':
      return { icon: 'bi-megaphone-fill', color: '#059669', bg: '#d1fae5', badgeText: 'Lab Call' };
    case 'record_access':
      return { icon: 'bi-shield-lock-fill', color: '#4f46e5', bg: '#e0e7ff', badgeText: 'Access Log' };
    case 'lab_test_ordered':
      return { icon: 'bi-eyedropper', color: '#2563eb', bg: '#dbeafe', badgeText: 'Lab Test' };
    case 'new_feedback':
      return { icon: 'bi-chat-square-heart-fill', color: '#d97706', bg: '#fef3c7', badgeText: 'Feedback' };
    case 'leave_request':
      return { icon: 'bi-calendar-x-fill', color: '#b45309', bg: '#fef3c7', badgeText: 'Leave Request' };
    case 'leave_approved':
      return { icon: 'bi-calendar-check-fill', color: '#059669', bg: '#d1fae5', badgeText: 'Approved' };
    case 'leave_rejected':
      return { icon: 'bi-calendar-x-fill', color: '#dc2626', bg: '#fee2e2', badgeText: 'Rejected' };
    default:
      return {
        icon: 'bi-bell-fill',
        color: '#1B2978',
        bg: '#EDF4FA',
        badgeText: 'Update',
      };
  }
}
