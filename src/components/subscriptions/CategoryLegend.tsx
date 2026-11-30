import { categories } from '../../data/subscriptions'

export function CategoryLegend() {
  return (
    <section className="category-strip">
      <span className="category-strip-label">A PLACE FOR EVERY PAYMENT</span>
      <div>
        {categories.map(category => (
          <span key={category}><i className={category.toLowerCase()} />{category}</span>
        ))}
      </div>
    </section>
  )
}
