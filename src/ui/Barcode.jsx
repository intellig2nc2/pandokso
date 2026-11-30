import React from 'react'

const barcodePattern = [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1]

export function Barcode() {
  return (
    <div className="barcode" aria-hidden="true">
      {barcodePattern.map((bar, index) => <i key={index} className={bar ? 'bar' : undefined} />)}
    </div>
  )
}
