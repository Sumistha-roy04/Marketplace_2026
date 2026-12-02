// CategoriesBar component
import {
  FaBook,
  FaBriefcase,
  FaCar,
  FaCouch,
  FaFutbol,
  FaHome,
  FaTshirt,
  FaTv,
} from "react-icons/fa";

const categories = [
  { name: "All Ads", icon: null },
  { name: "Vehicles", icon: <FaCar /> },
  { name: "Property", icon: <FaHome /> },
  { name: "Electronics", icon: <FaTv /> },
  { name: "Fashion", icon: <FaTshirt /> },
  { name: "Furniture", icon: <FaCouch /> },
  { name: "Jobs", icon: <FaBriefcase /> },
  { name: "Hobbies", icon: <FaFutbol /> },
  { name: "Books", icon: <FaBook /> },
];

function CategoriesBar({ selectedCategory, setSelectedCategory }) {
  // Render component UI
  return (
    <div className="mt-8 w-full py-4">
      <h2 className="mb-4 text-[1.25rem] font-bold tracking-[-0.02em] text-slate-900">
        Browse Categories
      </h2>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat, i) => {
          const isActive = selectedCategory === cat.name;

          return (
            <button
              key={i}
              onClick={() => setSelectedCategory(cat.name)}
              className={`group inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[0.88rem] font-medium transition-all duration-200 ${
                isActive
                  ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
              }`}
            >
              {cat.icon && (
                <span
                  className={`text-[0.95rem] transition-colors ${
                    isActive
                      ? "text-brand-300"
                      : "text-slate-400 group-hover:text-brand-600"
                  }`}
                >
                  {cat.icon}
                </span>
              )}
              {cat.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CategoriesBar;
