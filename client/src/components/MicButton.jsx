export default function MicButton({ isListening, onClick, disabled }) {
  return (
    <div className="flex justify-center py-5">
      <button
        onClick={onClick}
        disabled={disabled}
        className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 ${
          isListening
            ? "bg-red-500 mic-pulse"
            : "bg-purple-600 hover:bg-purple-500"
        } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
          className="w-7 h-7 text-white"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
          />
        </svg>
      </button>
    </div>
  );
}
