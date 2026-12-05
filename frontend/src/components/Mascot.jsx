// Bunny mascot shared by the login page and the app sidebar
export default function Mascot({ className = '' }) {
  return (
    <svg
              className={className}
              viewBox="0 0 140 140"
              aria-hidden="true"
            >
              <g
                stroke="#65769d"
                strokeWidth="2.5"
                strokeLinejoin="round"
              >
                <ellipse cx="49" cy="33" rx="15" ry="29"
                  fill="white" transform="rotate(-12 49 33)" />
                <ellipse cx="94" cy="33" rx="15" ry="29"
                  fill="white" transform="rotate(12 94 33)" />
    
                <ellipse cx="49" cy="30" rx="7" ry="19"
                  fill="#b8c9fa" stroke="none" />
                <ellipse cx="94" cy="30" rx="7" ry="19"
                  fill="#b8c9fa" stroke="none" />
    
                <ellipse cx="57" cy="119" rx="13" ry="15"
                  fill="white" />
                <ellipse cx="87" cy="119" rx="13" ry="15"
                  fill="white" />
                <ellipse cx="72" cy="104" rx="28" ry="25"
                  fill="white" />
                <ellipse cx="72" cy="69" rx="44" ry="37"
                  fill="white" />
    
                <path d="M42 69 Q49 60 56 69"
                  fill="none" strokeLinecap="round" />
    
                <ellipse cx="94" cy="65" rx="8" ry="10"
                  fill="#44516d" />
                <circle cx="96" cy="62" r="3"
                  fill="white" stroke="none" />
                <circle cx="91" cy="69" r="1.5"
                  fill="white" stroke="none" />
    
                <ellipse cx="43" cy="80" rx="9" ry="5"
                  fill="#f3b8d0" stroke="none" />
                <ellipse cx="101" cy="80" rx="9" ry="5"
                  fill="#f3b8d0" stroke="none" />
    
                <path
                  d="M67 73 Q72 80 77 73 M72 77 Q66 85 63 80 M72 77 Q78 85 81 80"
                  fill="none" strokeLinecap="round"
                />
    
                <path
                  d="M72 128 C30 102 55 89 72 104 C89 89 114 102 72 128Z"
                  fill="#829df1"
                />
    
                <ellipse cx="49" cy="106" rx="10" ry="8"
                  fill="white" />
                <ellipse cx="95" cy="106" rx="10" ry="8"
                  fill="white" />
    
                <path
                  d="M94 40 Q70 17 73 40 Q75 56 94 40 Q117 57 117 35 Q111 20 94 40Z"
                  fill="#a7baf4"
                />
                <circle cx="94" cy="40" r="6" fill="#d5dfff" />
              </g>
            </svg>
  )
}
