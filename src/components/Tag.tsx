interface TagProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}

const TAG_CLASS = 'badge badge-sm border transition-all' as const;
const TAG_SELECTED = 'badge-primary font-semibold shadow-sm' as const;
const TAG_DEFAULT = 'badge-ghost hover:bg-base-300 hover:text-base-content' as const;

const Tag = ({ label, selected = false, onClick }: TagProps) => {
  const className = `${TAG_CLASS} ${selected ? TAG_SELECTED : TAG_DEFAULT}`;

  if (onClick) {
    return (
      <button onClick={onClick} className={className}>
        #{label}
      </button>
    );
  }

  return <span className={className}>#{label}</span>;
};

export { TAG_CLASS, TAG_SELECTED, TAG_DEFAULT };
export default Tag;
