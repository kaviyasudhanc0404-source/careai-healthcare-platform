import React, { useState, useRef, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from './button';

interface TimePickerDropdownProps {
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
}

export const TimePickerDropdown: React.FC<TimePickerDropdownProps> = ({ 
  value, 
  onChange, 
  disabled 
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedHour, setSelectedHour] = useState('09');
  const [selectedMinute, setSelectedMinute] = useState('00');
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>('AM');
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Parse the incoming 24-hour format time
  useEffect(() => {
    if (value) {
      const [h, m] = value.split(':');
      const hour24 = parseInt(h);
      const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
      setSelectedHour(hour12.toString().padStart(2, '0'));
      setSelectedMinute(m);
      setSelectedPeriod(hour24 >= 12 ? 'PM' : 'AM');
    }
  }, [value]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Check if dropdown should open upward
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const dropdownHeight = 400; // Approximate dropdown height
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      // Open upward if not enough space below and more space above
      setOpenUpward(spaceBelow < dropdownHeight && spaceAbove > spaceBelow);
    }
  }, [isOpen]);

  const handleTimeChange = (hour: string, minute: string, period: 'AM' | 'PM') => {
    let hour24 = parseInt(hour);
    if (period === 'PM' && hour24 !== 12) hour24 += 12;
    if (period === 'AM' && hour24 === 12) hour24 = 0;
    
    const timeString = `${hour24.toString().padStart(2, '0')}:${minute}`;
    onChange(timeString);
  };

  const hours = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  const minutes = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0'));

  const displayTime = () => {
    if (!value) return 'Select time';
    const [h, m] = value.split(':');
    const hour24 = parseInt(h);
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    const period = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12.toString().padStart(2, '0')}:${m} ${period}`;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`
          w-full flex items-center gap-3 px-4 h-12 border rounded-2xl text-base font-semibold
          transition-all duration-300 text-left shadow-sm
          ${disabled
            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            : 'bg-white border-slate-200 hover:shadow-md hover:border-cyan-300 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100'
          }
        `}
      >
        <Clock className="h-5 w-5 text-cyan-500 flex-shrink-0" />
        <span className={value ? 'text-slate-800' : 'text-slate-400'}>
          {displayTime()}
        </span>
      </button>

      {/* Enhanced Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={dropdownRef}
            initial={{ opacity: 0, y: openUpward ? 10 : -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUpward ? 10 : -10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={`
              fixed z-[100] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-w-sm
              ${openUpward ? 'bottom-full mb-2' : 'top-full mt-2'}
            `}
            style={{
              left: containerRef.current?.getBoundingClientRect().left,
              width: containerRef.current?.getBoundingClientRect().width,
              ...(openUpward 
                ? { bottom: window.innerHeight - (containerRef.current?.getBoundingClientRect().top || 0) }
                : { top: containerRef.current?.getBoundingClientRect().bottom }
              )
            }}
          >
            <div className="p-4">
              {/* Header */}
              <div className="mb-3 pb-3 border-b border-slate-200">
                <div className="text-center">
                  <div className="text-2xl font-bold text-slate-900">
                    {selectedHour}:{selectedMinute}
                  </div>
                  <div className="text-lg font-bold text-cyan-500 mt-0.5">
                    {selectedPeriod}
                  </div>
                </div>
              </div>

              {/* Time Selection Grid */}
              <div className="grid grid-cols-3 gap-2">
                {/* Hours Column */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-600 text-center uppercase tracking-wider">
                    Hour
                  </div>
                  <div className="max-h-40 overflow-y-auto custom-scrollbar bg-slate-50 rounded-xl p-1.5">
                    <div className="space-y-0.5">
                      {hours.map((hour) => (
                        <button
                          key={hour}
                          type="button"
                          onClick={() => {
                            setSelectedHour(hour);
                            handleTimeChange(hour, selectedMinute, selectedPeriod);
                          }}
                          className={`
                            w-full py-2 px-2 rounded-lg text-sm font-bold transition-all duration-200
                            ${selectedHour === hour
                              ? 'bg-gradient-to-r from-cyan-500 to-cyan-600 text-white shadow-md'
                              : 'text-slate-700 hover:bg-white hover:shadow-sm'
                            }
                          `}
                        >
                          {hour}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Minutes Column */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-600 text-center uppercase tracking-wider">
                    Min
                  </div>
                  <div className="max-h-40 overflow-y-auto custom-scrollbar bg-slate-50 rounded-xl p-1.5">
                    <div className="space-y-0.5">
                      {minutes.map((minute) => (
                        <button
                          key={minute}
                          type="button"
                          onClick={() => {
                            setSelectedMinute(minute);
                            handleTimeChange(selectedHour, minute, selectedPeriod);
                          }}
                          className={`
                            w-full py-2 px-2 rounded-lg text-sm font-bold transition-all duration-200
                            ${selectedMinute === minute
                              ? 'bg-gradient-to-r from-cyan-500 to-cyan-600 text-white shadow-md'
                              : 'text-slate-700 hover:bg-white hover:shadow-sm'
                            }
                          `}
                        >
                          {minute}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* AM/PM Column */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-600 text-center uppercase tracking-wider">
                    Period
                  </div>
                  <div className="bg-slate-50 rounded-xl p-1.5">
                    <div className="space-y-1.5">
                      {(['AM', 'PM'] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => {
                            setSelectedPeriod(period);
                            handleTimeChange(selectedHour, selectedMinute, period);
                          }}
                          className={`
                            w-full py-3 px-2 rounded-lg text-sm font-black transition-all duration-200 uppercase
                            ${selectedPeriod === period
                              ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md'
                              : 'text-slate-700 hover:bg-white hover:shadow-sm'
                            }
                          `}
                        >
                          {period}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Done Button */}
              <div className="mt-3 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-full h-10 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
                >
                  Done
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: linear-gradient(to bottom, #cbd5e1, #94a3b8);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(to bottom, #94a3b8, #64748b);
        }
      `}</style>
    </div>
  );
};
