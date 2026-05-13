// Replace the dateRange logic in your sync script with this:
const startDate = new Date(data.daily.time[start]);
const endDate = new Date(data.daily.time[end - 1]);

weeks[labels[i]] = {
  dateRange: `${startDate.getMonth() + 1}/${startDate.getDate()} - ${endDate.getMonth() + 1}/${endDate.getDate()}`,
  // ... rest of the rainfall/temp data
};
