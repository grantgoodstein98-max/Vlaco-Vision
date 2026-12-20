const q=new URLSearchParams(location.search),token=q.get('token'),reset=token||q.has('reset'),form=document.querySelector('form')
if(reset){
 document.querySelector('h1').textContent=token?'Set new password':'Reset password'
 if(token){form.password.autocomplete='new-password';form.password.minLength=12;form.password.maxLength=256;form.password.placeholder='12–256 characters';form.email.parentElement.remove();history.replaceState(null,'','/admin')}
 else form.password.parentElement.remove()
 document.querySelector('a').outerHTML='<a href="/admin">Back to sign in</a>'
}
form.onsubmit=async e=>{
 e.preventDefault()
 const msg=form.querySelector('div')
 msg.textContent='Please wait…'
 try{
 const res=await fetch('/api/'+(reset?'reset':'login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),token})})
 if(!res.ok)throw Error((await res.json()).error)
 if(reset&&!token)msg.textContent='If eligible, check your email for a reset link.'
 else location.replace('/admin')
 }catch(err){msg.textContent=err.message}
}
