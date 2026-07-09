import { useEffect, useMemo, useState } from 'react';
import { apiRequest, API_BASE_URL } from './api';

const navigation = [
  { id: 'dashboard', label: 'Inicio' },
  { id: 'products', label: 'Productos' },
  { id: 'categories', label: 'Categorias' },
  { id: 'users', label: 'Usuarios' },
  { id: 'receipts', label: 'Pedidos' }
];

const emptyCategoryForm = { name: '', description: '' };
const emptyProductForm = {
  name: '',
  price: '',
  description: '',
  amount: '',
  imageUrl: '',
  categoryId: ''
};
const emptyRegisterForm = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  address: '',
  phoneNumber: ''
};
const emptyLoginForm = { email: '', password: '' };
const emptyReceiptForm = { userId: '', items: [{ productId: '', quantity: '1' }] };

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') {
    return '$0.00';
  }

  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2
  }).format(Number(value));
}

function sanitizeObject(values) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

function createReceiptItemRow() {
  return { productId: '', quantity: '1' };
}

function App() {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [systemInfo] = useState({
    message: 'Backend E-commerce funcionando',
    docs: 'http://localhost:8000/api/docs'
  });
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [currentUser, setCurrentUser] = useState(() => {
    const stored = localStorage.getItem('coltis-commerce-user');
    return stored ? JSON.parse(stored) : null;
  });

  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [categoryEditingId, setCategoryEditingId] = useState(null);
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [productEditingId, setProductEditingId] = useState(null);
  const [registerForm, setRegisterForm] = useState(emptyRegisterForm);
  const [loginForm, setLoginForm] = useState(emptyLoginForm);
  const [profileForm, setProfileForm] = useState(emptyRegisterForm);
  const [profileEditingId, setProfileEditingId] = useState(null);
  const [receiptForm, setReceiptForm] = useState(emptyReceiptForm);
  const [receiptLookupUserId, setReceiptLookupUserId] = useState('');
  const [receiptTitle, setReceiptTitle] = useState('Todos los pedidos');

  const categoryById = useMemo(() => new Map(categories.map((category) => [category.categoryId, category])), [categories]);
  const productById = useMemo(() => new Map(products.map((product) => [product.productId, product])), [products]);

  const stats = useMemo(() => {
    const receiptCount = receipts.length;
    const totalSales = receipts.reduce((sum, receipt) => sum + Number(receipt.total || 0), 0);

    return [
      { label: 'Productos', value: products.length },
      { label: 'Categorias', value: categories.length },
      { label: 'Pedidos', value: receiptCount },
      { label: 'Ventas', value: formatCurrency(totalSales) }
    ];
  }, [categories.length, products.length, receipts]);

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        firstName: currentUser.firstName || '',
        lastName: currentUser.lastName || '',
        email: currentUser.email || '',
        password: '',
        address: currentUser.address || '',
        phoneNumber: currentUser.phoneNumber || ''
      });
      setProfileEditingId(currentUser.userId || null);
      setReceiptForm((previous) => ({ ...previous, userId: String(currentUser.userId || previous.userId || '') }));
    } else {
      setProfileForm(emptyRegisterForm);
      setProfileEditingId(null);
    }
  }, [currentUser]);

  useEffect(() => {
    loadInitialData();
  }, []);

  async function loadInitialData() {
    setLoading(true);
    setError('');

    try {
      const [categoryResponse, productResponse, receiptResponse] = await Promise.all([
        apiRequest('/api/categories'),
        apiRequest('/api/products'),
        apiRequest('/api/receipts')
      ]);

      setCategories(Array.isArray(categoryResponse) ? categoryResponse : []);
      setProducts(Array.isArray(productResponse) ? productResponse : []);
      setReceipts(Array.isArray(receiptResponse) ? receiptResponse : []);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo conectar con el backend');
    } finally {
      setLoading(false);
    }
  }

  async function refreshCatalog() {
    try {
      const [categoryResponse, productResponse, receiptResponse] = await Promise.all([
        apiRequest('/api/categories'),
        apiRequest('/api/products'),
        apiRequest('/api/receipts')
      ]);

      setCategories(Array.isArray(categoryResponse) ? categoryResponse : []);
      setProducts(Array.isArray(productResponse) ? productResponse : []);
      setReceipts(Array.isArray(receiptResponse) ? receiptResponse : []);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar la informacion');
    }
  }

  function notify(nextMessage) {
    setMessage(nextMessage);
    window.clearTimeout(window.__coltisToastTimer);
    window.__coltisToastTimer = window.setTimeout(() => setMessage(''), 3500);
  }

  async function handleCategorySubmit(event) {
    event.preventDefault();

    try {
      const payload = sanitizeObject(categoryForm);

      if (categoryEditingId) {
        await apiRequest(`/api/categories/${categoryEditingId}`, {
          method: 'PUT',
          body: payload
        });
        notify('Categoria actualizada');
      } else {
        await apiRequest('/api/categories', {
          method: 'POST',
          body: payload
        });
        notify('Categoria creada');
      }

      setCategoryForm(emptyCategoryForm);
      setCategoryEditingId(null);
      await refreshCatalog();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function editCategory(category) {
    setCategoryEditingId(category.categoryId);
    setCategoryForm({
      name: category.name || '',
      description: category.description || ''
    });
    setActiveSection('categories');
  }

  async function deleteCategory(categoryId) {
    if (!window.confirm('¿Eliminar esta categoria?')) {
      return;
    }

    try {
      await apiRequest(`/api/categories/${categoryId}`, { method: 'DELETE' });
      notify('Categoria eliminada');
      await refreshCatalog();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleProductSubmit(event) {
    event.preventDefault();

    try {
      const payload = sanitizeObject({
        ...productForm,
        price: productForm.price === '' ? null : Number(productForm.price),
        amount: productForm.amount === '' ? null : Number(productForm.amount),
        categoryId: productForm.categoryId === '' ? null : Number(productForm.categoryId)
      });

      if (productEditingId) {
        await apiRequest(`/api/products/${productEditingId}`, {
          method: 'PUT',
          body: payload
        });
        notify('Producto actualizado');
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: payload
        });
        notify('Producto creado');
      }

      setProductForm(emptyProductForm);
      setProductEditingId(null);
      await refreshCatalog();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function editProduct(product) {
    setProductEditingId(product.productId);
    setProductForm({
      name: product.name || '',
      price: product.price ?? '',
      description: product.description || '',
      amount: product.amount ?? '',
      imageUrl: product.imageUrl || '',
      categoryId: product.category?.categoryId || product.categoryId || ''
    });
    setActiveSection('products');
  }

  async function deleteProduct(productId) {
    if (!window.confirm('¿Eliminar este producto?')) {
      return;
    }

    try {
      await apiRequest(`/api/products/${productId}`, { method: 'DELETE' });
      notify('Producto eliminado');
      await refreshCatalog();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();

    try {
      const response = await apiRequest('/api/users/register', {
        method: 'POST',
        body: sanitizeObject(registerForm)
      });

      setCurrentUser(response);
      localStorage.setItem('coltis-commerce-user', JSON.stringify(response));
      setRegisterForm(emptyRegisterForm);
      setLoginForm({ email: response.email || '', password: '' });
      notify('Usuario registrado y autenticado');
      setActiveSection('users');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();

    try {
      const response = await apiRequest('/api/users/login', {
        method: 'POST',
        body: sanitizeObject({
          ...loginForm,
          email: loginForm.email.trim().toLowerCase()
        })
      });

      setCurrentUser(response);
      localStorage.setItem('coltis-commerce-user', JSON.stringify(response));
      setLoginForm({ email: response.email || '', password: '' });
      notify('Sesion iniciada');
      setActiveSection('users');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();

    if (!profileEditingId) {
      setError('Primero inicia sesion o registra un usuario');
      return;
    }

    try {
      const payload = sanitizeObject({
        ...profileForm,
        email: profileForm.email.trim().toLowerCase()
      });

      const response = await apiRequest(`/api/users/${profileEditingId}`, {
        method: 'PUT',
        body: payload
      });

      setCurrentUser(response);
      localStorage.setItem('coltis-commerce-user', JSON.stringify(response));
      notify('Perfil actualizado');
      await refreshCatalog();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteProfile() {
    if (!profileEditingId || !window.confirm('¿Eliminar tu usuario actual?')) {
      return;
    }

    try {
      await apiRequest(`/api/users/${profileEditingId}`, { method: 'DELETE' });
      localStorage.removeItem('coltis-commerce-user');
      setCurrentUser(null);
      setProfileForm(emptyRegisterForm);
      notify('Usuario eliminado');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function updateReceiptItem(index, field, value) {
    setReceiptForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    }));
  }

  function addReceiptItem() {
    setReceiptForm((previous) => ({
      ...previous,
      items: [...previous.items, createReceiptItemRow()]
    }));
  }

  function removeReceiptItem(index) {
    setReceiptForm((previous) => ({
      ...previous,
      items: previous.items.length === 1 ? previous.items : previous.items.filter((_, itemIndex) => itemIndex !== index)
    }));
  }

  async function handleReceiptSubmit(event) {
    event.preventDefault();

    try {
      const payload = {
        userId: Number(receiptForm.userId),
        items: receiptForm.items
          .filter((item) => item.productId !== '' && item.quantity !== '')
          .map((item) => ({
            productId: Number(item.productId),
            quantity: Number(item.quantity)
          }))
      };

      if (!payload.userId || Number.isNaN(payload.userId)) {
        throw new Error('Debes indicar un id de usuario valido');
      }

      if (!payload.items.length) {
        throw new Error('Agrega al menos un producto al pedido');
      }

      await apiRequest('/api/receipts', {
        method: 'POST',
        body: payload
      });

      notify('Pedido creado');
      setReceiptForm({ userId: receiptForm.userId, items: [createReceiptItemRow()] });
      await refreshCatalog();
      setActiveSection('receipts');
      await loadReceiptsByUser(receiptForm.userId || '');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function loadAllReceipts() {
    try {
      const response = await apiRequest('/api/receipts');
      setReceipts(Array.isArray(response) ? response : []);
      setReceiptTitle('Todos los pedidos');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function loadReceiptsByUser(userId = receiptLookupUserId) {
    const normalizedUserId = String(userId || '').trim();

    if (!normalizedUserId) {
      await loadAllReceipts();
      setReceiptLookupUserId('');
      return;
    }

    try {
      const response = await apiRequest(`/api/receipts/user/${normalizedUserId}`);
      setReceipts(Array.isArray(response) ? response : []);
      setReceiptTitle(`Pedidos del usuario ${normalizedUserId}`);
      setReceiptLookupUserId(normalizedUserId);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteReceipt(receiptId) {
    if (!window.confirm('¿Eliminar este pedido?')) {
      return;
    }

    try {
      await apiRequest(`/api/receipts/${receiptId}`, { method: 'DELETE' });
      notify('Pedido eliminado');
      await loadReceiptsByUser(receiptLookupUserId);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function renderSection() {
    switch (activeSection) {
      case 'products':
        return (
          <section className="panel-grid two-col">
            <article className="panel-card form-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Catalogo</p>
                  <h2>{productEditingId ? 'Editar producto' : 'Nuevo producto'}</h2>
                </div>
                {productEditingId ? (
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      setProductEditingId(null);
                      setProductForm(emptyProductForm);
                    }}
                  >
                    Cancelar
                  </button>
                ) : null}
              </div>

              <form className="stack-form" onSubmit={handleProductSubmit}>
                <label>
                  Nombre
                  <input
                    value={productForm.name}
                    onChange={(event) => setProductForm({ ...productForm, name: event.target.value })}
                    placeholder="Chaqueta urbana"
                    required
                  />
                </label>
                <div className="split-fields">
                  <label>
                    Precio
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={productForm.price}
                      onChange={(event) => setProductForm({ ...productForm, price: event.target.value })}
                      placeholder="49.99"
                      required
                    />
                  </label>
                  <label>
                    Cantidad
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={productForm.amount}
                      onChange={(event) => setProductForm({ ...productForm, amount: event.target.value })}
                      placeholder="10"
                      required
                    />
                  </label>
                </div>
                <label>
                  Categoria
                  <select
                    value={productForm.categoryId}
                    onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })}
                  >
                    <option value="">Sin categoria</option>
                    {categories.map((category) => (
                      <option key={category.categoryId} value={category.categoryId}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  URL de imagen
                  <input
                    value={productForm.imageUrl}
                    onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })}
                    placeholder="https://..."
                  />
                </label>
                <label>
                  Descripcion
                  <textarea
                    rows="4"
                    value={productForm.description}
                    onChange={(event) => setProductForm({ ...productForm, description: event.target.value })}
                    placeholder="Descripcion comercial"
                  />
                </label>
                <button className="primary-button" type="submit">
                  {productEditingId ? 'Guardar cambios' : 'Crear producto'}
                </button>
              </form>
            </article>

            <article className="panel-card list-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Inventario</p>
                  <h2>Productos</h2>
                </div>
                <span className="pill">{products.length} items</span>
              </div>

              <div className="card-list">
                {products.map((product) => (
                  <article className="data-row" key={product.productId}>
                    <div className="data-main">
                      <h3>{product.name}</h3>
                      <p>{product.description || 'Sin descripcion'}</p>
                      <div className="meta-row">
                        <span>{formatCurrency(product.price)}</span>
                        <span>Stock: {product.amount}</span>
                        <span>
                          {product.category?.name || categoryById.get(product.category?.categoryId || product.categoryId)?.name || 'Sin categoria'}
                        </span>
                      </div>
                    </div>
                    <div className="row-actions">
                      <button type="button" onClick={() => editProduct(product)}>
                        Editar
                      </button>
                      <button type="button" className="danger" onClick={() => deleteProduct(product.productId)}>
                        Borrar
                      </button>
                    </div>
                  </article>
                ))}

                {!products.length ? <p className="empty-state">No hay productos creados.</p> : null}
              </div>
            </article>
          </section>
        );

      case 'categories':
        return (
          <section className="panel-grid two-col">
            <article className="panel-card form-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Clasificacion</p>
                  <h2>{categoryEditingId ? 'Editar categoria' : 'Nueva categoria'}</h2>
                </div>
                {categoryEditingId ? (
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      setCategoryEditingId(null);
                      setCategoryForm(emptyCategoryForm);
                    }}
                  >
                    Cancelar
                  </button>
                ) : null}
              </div>

              <form className="stack-form" onSubmit={handleCategorySubmit}>
                <label>
                  Nombre
                  <input
                    value={categoryForm.name}
                    onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })}
                    placeholder="Ropa"
                    required
                  />
                </label>
                <label>
                  Descripcion
                  <textarea
                    rows="4"
                    value={categoryForm.description}
                    onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })}
                    placeholder="Categoria principal"
                  />
                </label>
                <button className="primary-button" type="submit">
                  {categoryEditingId ? 'Guardar categoria' : 'Crear categoria'}
                </button>
              </form>
            </article>

            <article className="panel-card list-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Catalogo</p>
                  <h2>Categorias</h2>
                </div>
                <span className="pill">{categories.length} items</span>
              </div>

              <div className="card-list">
                {categories.map((category) => (
                  <article className="data-row" key={category.categoryId}>
                    <div className="data-main">
                      <h3>{category.name}</h3>
                      <p>{category.description || 'Sin descripcion'}</p>
                    </div>
                    <div className="row-actions">
                      <button type="button" onClick={() => editCategory(category)}>
                        Editar
                      </button>
                      <button type="button" className="danger" onClick={() => deleteCategory(category.categoryId)}>
                        Borrar
                      </button>
                    </div>
                  </article>
                ))}

                {!categories.length ? <p className="empty-state">No hay categorias creadas.</p> : null}
              </div>
            </article>
          </section>
        );

      case 'users':
        return (
          <section className="panel-grid three-col">
            <article className="panel-card form-card">
              <p className="eyebrow">Acceso</p>
              <h2>Iniciar sesion</h2>
              <form className="stack-form" onSubmit={handleLoginSubmit}>
                <label>
                  Email
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })}
                    placeholder="correo@ejemplo.com"
                    required
                  />
                </label>
                <label>
                  Contraseña
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })}
                    placeholder="Tu contraseña"
                    required
                  />
                </label>
                <button className="primary-button" type="submit">
                  Entrar
                </button>
              </form>
            </article>

            <article className="panel-card form-card">
              <p className="eyebrow">Registro</p>
              <h2>Crear usuario</h2>
              <form className="stack-form" onSubmit={handleRegisterSubmit}>
                <div className="split-fields">
                  <label>
                    Nombre
                    <input
                      value={registerForm.firstName}
                      onChange={(event) => setRegisterForm({ ...registerForm, firstName: event.target.value })}
                      placeholder="Juan"
                      required
                    />
                  </label>
                  <label>
                    Apellido
                    <input
                      value={registerForm.lastName}
                      onChange={(event) => setRegisterForm({ ...registerForm, lastName: event.target.value })}
                      placeholder="Perez"
                      required
                    />
                  </label>
                </div>
                <label>
                  Email
                  <input
                    type="email"
                    value={registerForm.email}
                    onChange={(event) => setRegisterForm({ ...registerForm, email: event.target.value })}
                    placeholder="correo@ejemplo.com"
                    required
                  />
                </label>
                <label>
                  Contraseña
                  <input
                    type="password"
                    value={registerForm.password}
                    onChange={(event) => setRegisterForm({ ...registerForm, password: event.target.value })}
                    placeholder="Crea una contraseña"
                    required
                  />
                </label>
                <label>
                  Direccion
                  <input
                    value={registerForm.address}
                    onChange={(event) => setRegisterForm({ ...registerForm, address: event.target.value })}
                    placeholder="Calle 123"
                  />
                </label>
                <label>
                  Telefono
                  <input
                    value={registerForm.phoneNumber}
                    onChange={(event) => setRegisterForm({ ...registerForm, phoneNumber: event.target.value })}
                    placeholder="3001234567"
                  />
                </label>
                <button className="primary-button" type="submit">
                  Registrar y entrar
                </button>
              </form>
            </article>

            <article className="panel-card form-card">
              <p className="eyebrow">Perfil</p>
              <h2>Usuario actual</h2>

              {currentUser ? (
                <>
                  <form className="stack-form" onSubmit={handleProfileSubmit}>
                    <div className="split-fields">
                      <label>
                        Nombre
                        <input
                          value={profileForm.firstName}
                          onChange={(event) => setProfileForm({ ...profileForm, firstName: event.target.value })}
                        />
                      </label>
                      <label>
                        Apellido
                        <input
                          value={profileForm.lastName}
                          onChange={(event) => setProfileForm({ ...profileForm, lastName: event.target.value })}
                        />
                      </label>
                    </div>
                    <label>
                      Email
                      <input
                        type="email"
                        value={profileForm.email}
                        onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })}
                      />
                    </label>
                    <label>
                      Nueva contraseña
                      <input
                        type="password"
                        value={profileForm.password}
                        onChange={(event) => setProfileForm({ ...profileForm, password: event.target.value })}
                        placeholder="Deja vacio para no cambiar"
                      />
                    </label>
                    <label>
                      Direccion
                      <input
                        value={profileForm.address}
                        onChange={(event) => setProfileForm({ ...profileForm, address: event.target.value })}
                      />
                    </label>
                    <label>
                      Telefono
                      <input
                        value={profileForm.phoneNumber}
                        onChange={(event) => setProfileForm({ ...profileForm, phoneNumber: event.target.value })}
                      />
                    </label>
                    <button className="primary-button" type="submit">
                      Guardar perfil
                    </button>
                  </form>
                  <button className="danger-button" type="button" onClick={deleteProfile}>
                    Eliminar usuario
                  </button>
                </>
              ) : (
                <div className="empty-state compact">
                  Aun no hay una sesion activa. Registra o inicia sesion para editar tu perfil.
                </div>
              )}
            </article>
          </section>
        );

      case 'receipts':
        return (
          <section className="panel-grid two-col wide-left">
            <article className="panel-card form-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Pedidos</p>
                  <h2>Nuevo pedido</h2>
                </div>
              </div>

              <form className="stack-form" onSubmit={handleReceiptSubmit}>
                <label>
                  Id de usuario
                  <input
                    type="number"
                    min="1"
                    value={receiptForm.userId}
                    onChange={(event) => setReceiptForm({ ...receiptForm, userId: event.target.value })}
                    placeholder={currentUser?.userId || '1'}
                    required
                  />
                </label>

                <div className="receipt-items">
                  <div className="items-head">
                    <span>Productos del pedido</span>
                    <button className="ghost-button" type="button" onClick={addReceiptItem}>
                      Agregar linea
                    </button>
                  </div>

                  {receiptForm.items.map((item, index) => (
                    <div className="receipt-item" key={`${index}-${item.productId}`}>
                      <label>
                        Producto
                        <select
                          value={item.productId}
                          onChange={(event) => updateReceiptItem(index, 'productId', event.target.value)}
                          required
                        >
                          <option value="">Selecciona</option>
                          {products.map((product) => (
                            <option key={product.productId} value={product.productId}>
                              {product.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Cantidad
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(event) => updateReceiptItem(index, 'quantity', event.target.value)}
                          required
                        />
                      </label>
                      <button
                        className="remove-line"
                        type="button"
                        onClick={() => removeReceiptItem(index)}
                        aria-label="Eliminar linea"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <button className="primary-button" type="submit">
                  Crear pedido
                </button>
              </form>
            </article>

            <article className="panel-card list-card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Consulta</p>
                  <h2>{receiptTitle}</h2>
                </div>
                <span className="pill">{receipts.length} pedidos</span>
              </div>

              <div className="receipt-filter">
                <input
                  type="number"
                  min="1"
                  value={receiptLookupUserId}
                  onChange={(event) => setReceiptLookupUserId(event.target.value)}
                  placeholder="Filtrar por usuario"
                />
                <button type="button" onClick={() => loadReceiptsByUser(receiptLookupUserId)}>
                  Buscar
                </button>
                <button type="button" className="ghost-button" onClick={loadAllReceipts}>
                  Ver todos
                </button>
              </div>

              <div className="card-list receipts-list">
                {receipts.map((receipt) => (
                  <article className="receipt-card" key={receipt.receiptId}>
                    <div className="receipt-top">
                      <div>
                        <h3>Pedido #{receipt.receiptId}</h3>
                        <p>
                          Usuario {receipt.userId} {receipt.userEmail ? `· ${receipt.userEmail}` : ''}
                        </p>
                      </div>
                      <div className="receipt-badges">
                        <span>{formatCurrency(receipt.total)}</span>
                        <span>{receipt.amountOfItems} items</span>
                      </div>
                    </div>

                    <div className="receipt-meta">
                      <span>{receipt.createdAt ? new Date(receipt.createdAt).toLocaleString('es-CO') : 'Sin fecha'}</span>
                    </div>

                    <ul className="receipt-lines">
                      {(receipt.items || []).map((item) => (
                        <li key={`${receipt.receiptId}-${item.productId}`}>
                          <strong>{item.productName || productById.get(item.productId)?.name || `Producto ${item.productId}`}</strong>
                          <span>
                            {item.quantity} x {formatCurrency(item.unitPrice)} = {formatCurrency(item.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="row-actions compact-actions">
                      <button type="button" className="danger" onClick={() => deleteReceipt(receipt.receiptId)}>
                        Borrar
                      </button>
                    </div>
                  </article>
                ))}

                {!receipts.length ? <p className="empty-state">No hay pedidos para mostrar.</p> : null}
              </div>
            </article>
          </section>
        );

      default:
        return (
          <section className="panel-grid dashboard-grid">
            <article className="hero-card panel-card">
              <div>
                <p className="eyebrow">Backend e-commerce</p>
                <h2>Panel React conectado al backend</h2>
                <p>Crea y administra productos, categorias, usuarios y pedidos desde una interfaz unificada.</p>
              </div>
              <div className="hero-links">
                <a href={`${API_BASE_URL}/swagger-ui.html`} target="_blank" rel="noreferrer">
                  Swagger
                </a>
                <a href={API_BASE_URL} target="_blank" rel="noreferrer">
                  API raiz
                </a>
              </div>
            </article>

            <article className="panel-card info-card">
              <p className="eyebrow">Sesion</p>
              <h3>{currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Sin usuario'}</h3>
              <p>{currentUser?.email || 'Inicia sesion para guardar tu perfil'}</p>
              <div className="tag-row">
                <span className="pill">{currentUser?.userId ? `Usuario ${currentUser.userId}` : 'Anonimo'}</span>
                <span className="pill">{loading ? 'Cargando' : 'Listo'}</span>
              </div>
            </article>

            <article className="panel-card info-card">
              <p className="eyebrow">Servidor</p>
              <h3>{systemInfo?.message || 'Backend funcionando'}</h3>
              <p>{systemInfo?.docs || 'Sin respuesta del backend'}</p>
            </article>

            {stats.map((stat) => (
              <article className="panel-card metric-card" key={stat.label}>
                <p className="eyebrow">{stat.label}</p>
                <h3>{stat.value}</h3>
              </article>
            ))}
          </section>
        );
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="brand">Coltis Commerce</p>
          <h1>Frontend React</h1>
          <p className="sidebar-copy">Panel administrativo para consumir el backend de e-commerce.</p>
        </div>

        <nav className="nav-list">
          {navigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activeSection === item.id ? 'nav-item active' : 'nav-item'}
              onClick={() => setActiveSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <p>API base</p>
          <strong>{API_BASE_URL}</strong>
          <button type="button" className="ghost-button" onClick={loadInitialData}>
            Refrescar datos
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Backend conectado</p>
            <h2>{navigation.find((item) => item.id === activeSection)?.label || 'Inicio'}</h2>
          </div>
          <div className="topbar-actions">
            <span className={loading ? 'status status-loading' : 'status status-ready'}>
              {loading ? 'Sincronizando' : 'Conectado'}
            </span>
            <button type="button" onClick={loadInitialData}>
              Actualizar todo
            </button>
          </div>
        </header>

        {error ? <div className="flash flash-error">{error}</div> : null}
        {message ? <div className="flash flash-success">{message}</div> : null}

        {renderSection()}
      </main>
    </div>
  );
}

export default App;