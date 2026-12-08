import { dropIndex, moveItem, slotTops, stackHeight } from '../reorder';

describe('FM-27 reordenar arrastrando', () => {
  it('moveItem mueve hacia abajo, hacia arriba y acota el destino', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 1, 99)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b', 'c'], 1, -5)).toEqual(['b', 'a', 'c']);
  });
  it('moveItem con índice inválido devuelve una copia sin cambios', () => {
    const list = ['a', 'b'];
    const out = moveItem(list, 5, 0);
    expect(out).toEqual(list);
    expect(out).not.toBe(list);
  });
  it('slotTops y stackHeight apilan con hueco', () => {
    expect(slotTops([40, 60, 20], 8)).toEqual([0, 48, 116]);
    expect(stackHeight([40, 60, 20], 8)).toBe(136);
    expect(stackHeight([], 8)).toBe(0);
  });
  it('dropIndex: sin moverse se queda; al pasar el centro de la vecina cambia', () => {
    const h = [50, 50, 50, 50];
    expect(dropIndex(h, 1, 0, 10)).toBe(1);
    expect(dropIndex(h, 1, 59, 10)).toBe(1);
    expect(dropIndex(h, 1, 61, 10)).toBe(2);
    expect(dropIndex(h, 1, -61, 10)).toBe(0);
    expect(dropIndex(h, 0, 1000, 10)).toBe(3);
  });
  it('dropIndex con alturas distintas usa el centro de cada fila', () => {
    // filas: 0-100, 110-130, 140-240 → centros 50, 120, 190
    expect(dropIndex([100, 20, 100], 1, 75, 10)).toBe(2); // centro arrastrado 120+75=195 > 190
    expect(dropIndex([100, 20, 100], 1, -71, 10)).toBe(0); // 120-71=49 < 50
  });
});
