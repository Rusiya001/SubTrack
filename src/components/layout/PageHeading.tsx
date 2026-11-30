import { Icon } from '../ui/Icon'

type PageHeadingProps = {
  title: string
  description: string
  onAdd: () => void
  disabled?: boolean
}

export function PageHeading({ title, description, onAdd, disabled }: PageHeadingProps) {
  return (
    <section className="page-heading">
      <div>
        <p className="eyebrow">YOUR MONEY, A LITTLE MORE MINDFUL</p>
        <h1>{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>
      <button className="primary-button add-button" onClick={onAdd} disabled={disabled}>
        <Icon name="plus" size={18} />Add subscription
      </button>
    </section>
  )
}
