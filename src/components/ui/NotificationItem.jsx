import { useState } from 'react';
import toast from 'react-hot-toast';

export const NotificationItem = ({ schedule, skipSchedule, approveSchedule }) => {
  const [editableAmount, setEditableAmount] = useState(schedule.amount ? schedule.amount.toString() : '');

  const handleApprove = async () => {
    const finalAmount = parseFloat(editableAmount);
    if (isNaN(finalAmount) || finalAmount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    await approveSchedule({ ...schedule, amount: finalAmount });
  };

  return (
    <div className="bg-[#161B26] p-4 rounded-2xl border border-white/[0.08] flex flex-col gap-3 relative overflow-hidden group hover:border-white/[0.14] transition-all">
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-purple-500/5 pointer-events-none"></div>
      
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start z-10 gap-3">
        <div>
          <h4 className="font-bold text-[#F8FAFC]">{schedule.description || schedule.category}</h4>
          <div className="text-xs text-[#94A3B8] flex gap-2 mt-1">
            <span className="bg-[#161B26] border border-white/[0.06] px-2 py-0.5 rounded-full text-[#CBD5E1]">{schedule.category}</span>
            <span className="bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full">
              {schedule.frequency === 'Once' ? 'One Time' : schedule.frequency}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-[#161B26] px-3 py-1.5 rounded-xl border border-white/[0.08] focus-within:border-blue-500 transition-all shrink-0">
          <span className="text-[#94A3B8] text-sm font-bold">LKR</span>
          <input 
            type="number"
            value={editableAmount}
            onChange={(e) => setEditableAmount(e.target.value)}
            className="w-20 bg-transparent text-right text-rose-400 font-semibold focus:outline-none"
          />
        </div>
      </div>

      <div className="flex gap-2 w-full mt-2 z-10">
        <button 
          onClick={async () => await skipSchedule(schedule)}
          className="flex-1 h-8 px-3 bg-[#161B26] hover:bg-white/[0.08] text-[#CBD5E1] rounded-lg font-medium transition-colors border border-white/[0.08] text-xs text-center cursor-pointer"
        >
          Skip
        </button>
        <button 
          onClick={handleApprove}
          className="flex-[2] h-8 px-3 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg font-medium transition-colors text-xs text-center cursor-pointer"
        >
          Verify & Add
        </button>
      </div>
    </div>
  );
};

export const TabFallback = () => (
  <div className="w-full flex items-center justify-center p-12">
    <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
  </div>
);

export default NotificationItem;
